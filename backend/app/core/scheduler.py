import re
import logging
from zoneinfo import ZoneInfo
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from datetime import datetime, timedelta, timezone
from app.core.database import SessionLocal
from app.core.redis import get_redis
from app.models.medication import Medication, Appointment
from app.models.glucose import GlucoseLog
from app.models.patient import Patient
from app.services.notification import send_to_patient, retry_pending
from app.services.tip_generator import generate_tip

logger = logging.getLogger(__name__)
scheduler = BackgroundScheduler()


def _get_offset(tz_name: str) -> int:
    now = datetime.now(ZoneInfo(tz_name))
    return int(now.utcoffset().total_seconds() / 3600)


def _parse_local_time(time_str: str) -> tuple[int, int] | None:
    try:
        s = time_str.replace("\u202f", " ").strip()
        s = re.sub(r"\.(\d{2})", r":\1", s)
        match = re.match(r"^(\d{1,2})(?::(\d{1,2}))?\s*([AaPp][Mm])?$", s)
        if not match:
            raise ValueError(s)
        h = int(match.group(1))
        m = int(match.group(2) or 0)
        mer = (match.group(3) or "").upper()
        if mer == "PM" and h != 12:
            h += 12
        if mer == "AM" and h == 12:
            h = 0
        if 0 <= h < 24 and 0 <= m < 60:
            return (h, m)
    except (ValueError, IndexError):
        pass
    logger.warning(f"Unparseable medication time: {time_str!r}")
    return None


def _parse_time_to_utc(time_str: str, tz_name: str = "Africa/Addis_Ababa") -> tuple[int, int] | None:
    parsed = _parse_local_time(time_str)
    if parsed is None:
        return None
    h, m = parsed
    offset = _get_offset(tz_name)
    utc_h = (h - offset) % 24
    return (utc_h, m)


def _split_times(t: str | None) -> list[str]:
    if not t:
        return []
    return [x.strip() for x in t.split(",") if x.strip()]


def send_medication_reminder(patient_id: str, med_name: str, med_dose: str, time_str: str):
    send_to_patient(
        patient_id,
        f"Time for {med_name}",
        f"Take {med_dose} of {med_name}",
        {"screen": "log"},
    )


def _get_patient_tz(patient_id) -> str:
    db = SessionLocal()
    try:
        patient = db.query(Patient).filter(Patient.id == patient_id).first()
        return patient.timezone if patient else "Africa/Addis_Ababa"
    finally:
        db.close()


def schedule_medication(med):
    med_id = str(med.id)
    unschedule_medication(med_id)
    tz_name = _get_patient_tz(med.patient_id)
    times = _split_times(med.times)
    for t in times:
        parsed = _parse_time_to_utc(t, tz_name)
        if parsed is None:
            logger.warning(f"Skipping med {med_id} — unparseable time {t!r}")
            continue
        h, m = parsed
        job_id = f"med_{med_id}_{h:02d}{m:02d}"
        scheduler.add_job(
            send_medication_reminder,
            CronTrigger(hour=h, minute=m, timezone="UTC"),
            id=job_id,
            args=[str(med.patient_id), med.name, med.dose, t],
            replace_existing=True,
            misfire_grace_time=300,
        )


def unschedule_medication(med_id: str):
    existing = list(scheduler.get_jobs())
    for job in existing:
        if job.id.startswith(f"med_{med_id}_"):
            scheduler.remove_job(job.id)


def reschedule_all_medications():
    db = SessionLocal()
    try:
        meds = db.query(Medication).all()
        for med in meds:
            schedule_medication(med)
        logger.info(f"Rescheduled {len(meds)} medications")
    finally:
        db.close()


def trigger_reschedule_all_medications():
    """Public wrapper to reschedule medications (callable from API endpoints)."""
    reschedule_all_medications()


def reset_taken_today():
    db = SessionLocal()
    try:
        count = db.query(Medication).update(
            {"taken_today": False, "taken_times": None, "skipped_times": None},
            synchronize_session=False,
        )
        db.commit()
        logger.info(f"Reset taken_today for {count} medications")
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to reset taken_today: {e}")
    finally:
        db.close()


def glucose_nudge():
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        patient_ids = set()
        for log in db.query(GlucoseLog.patient_id).filter(
            GlucoseLog.timestamp >= today_start,
            GlucoseLog.reading_type == "Fasting",
        ).distinct():
            patient_ids.add(log[0])
        all_patients = db.query(Patient).all()
        for p in all_patients:
            if p.id not in patient_ids:
                send_to_patient(
                    str(p.id),
                    "Morning glucose check",
                    "Log your fasting glucose reading to track your morning levels",
                    {"screen": "log"},
                )
        logger.info("Glucose nudge sent")
    except Exception as e:
        logger.error(f"Glucose nudge failed: {e}")
    finally:
        db.close()


def evening_checkin():
    db = SessionLocal()
    try:
        patient_ids = set()
        for med in db.query(Medication).all():
            times = _split_times(med.times)
            taken = set(_split_times(med.taken_times))
            skipped = set(_split_times(med.skipped_times))
            done = taken | skipped
            pending = [t for t in times if t not in done]
            if pending:
                patient_ids.add(str(med.patient_id))
        for pid in patient_ids:
            send_to_patient(
                pid,
                "Evening medication check",
                "You have pending medications for today. Don't forget to take them!",
                {"screen": "log"},
            )
        logger.info("Evening check-in sent")
    except Exception as e:
        logger.error(f"Evening check-in failed: {e}")
    finally:
        db.close()


def appointment_reminders():
    db = SessionLocal()
    try:
        utc_now = datetime.now(timezone.utc)
        for apt, tz_name in db.query(Appointment, Patient.timezone).join(Patient, Appointment.patient_id == Patient.id).filter(Appointment.date >= utc_now - timedelta(days=14)).all():
            offset = _get_offset(tz_name)
            local_today = (utc_now + timedelta(hours=offset)).date()
            apt_local = (apt.date.astimezone(timezone.utc) + timedelta(hours=offset)).date()
            diff_days = (apt_local - local_today).days
            if diff_days == 7 and not apt.reminder_7d_sent:
                send_to_patient(
                    str(apt.patient_id),
                    f"Appointment in 7 days: {apt.title}",
                    f"At {apt.hospital} — {apt.date.strftime('%b %d at %I:%M %p')}",
                    {"screen": "appointments"},
                )
                apt.reminder_7d_sent = True
            elif diff_days == 1 and not apt.reminder_1d_sent:
                send_to_patient(
                    str(apt.patient_id),
                    f"Appointment tomorrow: {apt.title}",
                    f"At {apt.hospital} — {apt.date.strftime('%b %d at %I:%M %p')}",
                    {"screen": "appointments"},
                )
                apt.reminder_1d_sent = True
            elif diff_days == 0 and not apt.reminder_0d_sent:
                send_to_patient(
                    str(apt.patient_id),
                    f"Today's the day: {apt.title}",
                    f"Your appointment at {apt.hospital} is today at {apt.date.strftime('%I:%M %p')}. Please don't miss it!",
                    {"screen": "appointments"},
                )
                apt.reminder_0d_sent = True
        db.commit()
        logger.info("Appointment reminders checked")
    except Exception as e:
        db.rollback()
        logger.error(f"Appointment reminders failed: {e}")
    finally:
        db.close()


def _safe_zone(tz_name: str | None) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name or "Africa/Addis_Ababa")
    except Exception:
        return ZoneInfo("Africa/Addis_Ababa")


def send_daily_tip(patient_id: str):
    db = SessionLocal()
    try:
        patient = db.query(Patient).filter(Patient.id == patient_id).first()
        if not patient:
            return
        local_date = datetime.now(_safe_zone(patient.timezone)).strftime("%Y-%m-%d")
        r = get_redis()
        notify_key = f"tip_notify_{patient.id}_{local_date}"
        if r.get(notify_key):
            return
        result = generate_tip(patient, db)
        if not result:
            return
        if (patient.language or "en") == "am":
            title = "የዛሬ ምክርዎ ዝግጁ ነው"
            fallback_body = "የዛሬን ምክር ለማየት ጤናችን AIን ይክፈቱ።"
        else:
            title = "Your daily tip is ready"
            fallback_body = "Open Tenachin AI to see today's tip."
        body = result.get("title") or fallback_body
        send_to_patient(str(patient.id), title, body, {"screen": "tips"})
        r.setex(notify_key, 60 * 60 * 36, "1")
        logger.info(f"Daily tip notification sent for patient {patient.id}")
    except Exception as e:
        logger.error(f"Daily tip notification failed for {patient_id}: {e}")
    finally:
        db.close()


def schedule_tip(patient):
    patient_id = str(patient.id)
    unschedule_tip(patient_id)
    tz = _safe_zone(patient.timezone)
    scheduler.add_job(
        send_daily_tip,
        CronTrigger(hour=8, minute=0, timezone=tz),
        id=f"tip_{patient_id}",
        args=[patient_id],
        replace_existing=True,
        misfire_grace_time=3600,
    )


def unschedule_tip(patient_id: str):
    job_id = f"tip_{patient_id}"
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)


def reschedule_all_tip_jobs():
    db = SessionLocal()
    try:
        patients = db.query(Patient).all()
        for patient in patients:
            schedule_tip(patient)
        logger.info(f"Rescheduled daily tips for {len(patients)} patients")
    finally:
        db.close()


def start():
    scheduler.add_job(reset_taken_today, CronTrigger(hour=0, minute=0, timezone="UTC"), id="reset_taken_today", replace_existing=True)
    scheduler.add_job(glucose_nudge, CronTrigger(hour=6, minute=0, timezone="UTC"), id="glucose_nudge", replace_existing=True)
    scheduler.add_job(evening_checkin, CronTrigger(hour=18, minute=0, timezone="UTC"), id="evening_checkin", replace_existing=True)
    scheduler.add_job(appointment_reminders, CronTrigger(hour=5, minute=0, timezone="UTC"), id="appointment_reminders", replace_existing=True, misfire_grace_time=300)
    scheduler.add_job(retry_pending, IntervalTrigger(minutes=5), id="retry_pending", replace_existing=True)
    scheduler.start()
    reschedule_all_medications()
    reschedule_all_tip_jobs()
    logger.info("Scheduler started — event-based med reminders")


def shutdown():
    scheduler.shutdown(wait=False)
    logger.info("Scheduler shut down")
