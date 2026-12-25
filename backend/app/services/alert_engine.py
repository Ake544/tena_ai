import logging
from datetime import datetime, timedelta, timezone
from app.models.alert import Alert
from app.models.glucose import GlucoseLog
from app.models.medication import Medication
from app.models.symptom import SymptomLog

logger = logging.getLogger(__name__)


def evaluate_alerts(patient_id, db) -> list[Alert]:
    now = datetime.now(timezone.utc)
    new_alerts = []

    rules = [
        _check_high_fasting_trend,
        _check_critical_high,
        _check_critical_low,
        _check_missed_meds,
        _check_chest_pain,
    ]

    for rule in rules:
        try:
            alert = rule(patient_id, db, now)
            if alert:
                db.add(alert)
                db.commit()
                new_alerts.append(alert)
        except Exception as e:
            logger.error(f"Alert rule {rule.__name__} failed: {e}")
            db.rollback()

    return new_alerts


ACTIONS = {
    "high_fasting_trend": "soon",
    "critical_high": "now",
    "critical_low": "now",
    "missed_meds": "soon",
    "chest_pain": "now",
}


def _check_high_fasting_trend(patient_id, db, now) -> Alert | None:
    cutoff = now - timedelta(days=3)
    logs = db.query(GlucoseLog).filter(
        GlucoseLog.patient_id == patient_id,
        GlucoseLog.reading_type == "Fasting",
        GlucoseLog.timestamp >= cutoff,
        GlucoseLog.value > 250,
    ).order_by(GlucoseLog.timestamp.desc()).all()
    if len(logs) >= 3:
        existing = db.query(Alert).filter(
            Alert.patient_id == patient_id,
            Alert.category == "high_fasting_trend",
            Alert.created_at >= now - timedelta(days=1),
        ).first()
        if not existing:
            vals = [g.value for g in logs]
            return Alert(
                patient_id=patient_id,
                title="High fasting trend detected",
                body=f"Your fasting glucose has been consistently high: {', '.join(str(v) for v in vals)} mg/dL over {len(logs)} days. Review your evening meal and medication timing. Contact your doctor if the pattern continues.",
                severity="warning",
                category="high_fasting_trend",
                action=ACTIONS["high_fasting_trend"],
            )
    return None


def _check_critical_high(patient_id, db, now) -> Alert | None:
    cutoff = now - timedelta(hours=6)
    high_thresholds = {
        "Post-Breakfast": 180,
        "Post-Lunch": 180,
        "Bedtime": 150,
        "Fasting": 130,
        "Pre-Lunch": 130,
        "Pre-Dinner": 130,
    }
    recent = db.query(GlucoseLog).filter(
        GlucoseLog.patient_id == patient_id,
        GlucoseLog.timestamp >= cutoff,
    ).all()
    triggered = None
    for log in recent:
        threshold = high_thresholds.get(log.reading_type)
        if threshold is not None and log.value is not None and log.value > threshold:
            triggered = log
            break
    if triggered:
        existing = db.query(Alert).filter(
            Alert.patient_id == patient_id,
            Alert.category == "critical_high",
            Alert.created_at >= cutoff,
        ).first()
        if not existing:
            return Alert(
                patient_id=patient_id,
                title="High (above target)",
                body=f"""High (above target)

Your glucose reading is {triggered.value} mg/dL, which is above your target. Wash and dry your hands, then test again to confirm. If it stays high, contact your doctor today, and do not change your medicine dose unless your care plan or doctor tells you to. Seek emergency care immediately if you have vomiting, stomach pain, deep or difficult breathing, fruity-smelling breath, confusion, or unusual sleepiness.

In Afaan Oromo:

Ol’aanaa

Safarri sukkaara keessanii {triggered.value} mg/dL dha; kun karoora keessanii ol. Harka keessan dhiqaa gogsaa, mirkaneessuufis irra deebi’aa safaraa. Yoo ol’aanaa ta’ee ture, har’uma doktora keessan quunnamaa; karoorri kunuunsa keessanii yookiin doktorri keessan yoo isinitti hime malee hamma qorichaa hin jijjiirinaa. Yoo isin ol deebisaa, garaa isin dhukkubaa, hafuura baafachuun isinitti ulfaataa yookiin gad fagaataa, afuurri keessan urgaa fuduraa qabaataa, sammuun isinitti makamaa yookiin hirribni hin baratamne isin qabate, battaluma sana yaala hatattamaa barbaadaa.

In Amharic:

ከፍተኛ (ከዒላማው በላይ)

የደምዎ የስኳር መጠን {triggered.value} mg/dL ሲሆን ከዒላማዎ በላይ ነው። እጅዎን ታጥበው ካደረቁ በኋላ ለማረጋገጥ እንደገና ይመርምሩ። ከፍ ብሎ ከቀጠለ ዛሬውኑ ሐኪምዎን ያማክሩ፤ የሕክምና ዕቅድዎ ወይም ሐኪምዎ ካላዘዘዎት በስተቀር የመድኃኒትዎን መጠን አይቀይሩ። ማስታወክ፣ የሆድ ሕመም፣ ጥልቅ ወይም አስቸጋሪ አተነፋፈስ፣ ፍራፍሬ የሚመስል የትንፋሽ ጠረን፣ ግራ መጋባት ወይም ያልተለመደ እንቅልፍ ካጋጠመዎት ወዲያውኑ የድንገተኛ ሕክምና ያግኙ።""",
                severity="urgent",
                category="critical_high",
                action=ACTIONS["critical_high"],
            )
    return None


def _check_critical_low(patient_id, db, now) -> Alert | None:
    cutoff = now - timedelta(hours=6)
    low_thresholds = {
        "Post-Breakfast": 70,
        "Post-Lunch": 70,
        "Bedtime": 70,
        "Fasting": 70,
        "Pre-Lunch": 70,
        "Pre-Dinner": 70,
    }
    recent = db.query(GlucoseLog).filter(
        GlucoseLog.patient_id == patient_id,
        GlucoseLog.timestamp >= cutoff,
    ).all()
    triggered = None
    for log in recent:
        threshold = low_thresholds.get(log.reading_type)
        if threshold is not None and log.value is not None and log.value < threshold:
            triggered = log
            break
    if triggered:
        existing = db.query(Alert).filter(
            Alert.patient_id == patient_id,
            Alert.category == "critical_low",
            Alert.created_at >= cutoff,
        ).first()
        if not existing:
            return Alert(
                patient_id=patient_id,
                title="Low (below target)",
                body=f"""Low (below target)

Your glucose reading is {triggered.value} mg/dL, which is below your target. If you are awake and can swallow, take 15 g of fast-acting sugar now (such as half a cup of juice or regular soda), then test again after 15 minutes. Repeat if it is still below 70 mg/dL, and eat a meal or snack once it recovers. If you are confused, fainting, having a seizure, or cannot swallow, someone must call for emergency help immediately and put nothing in your mouth.

In Afaan Oromo:

Gadi aanaa

Safarri sukkaara keessanii {triggered.value} mg/dL dha; kun karoora keessanii gadi. Yoo dammaqxanii jirtanii fi liqimsuu dandeessan, amma sukkaara dafee hojjetu giraama 15 (fkn. cuunfaa yookiin lallaafaa sukkaara qabu walakkaa kubbaayyaa) fudhadhaa, daqiiqaa 15 boodas irra deebi’aa safaraa. Yoo ammas 70 mg/dL gadi ta’e irra deebi’aa fudhadhaa; yeroo sirratu immoo nyaata nyaadhaa. Yoo sammuun isinitti makame, of wallaaltan, gaggabdan yookiin liqimsuu dadhabdan, namni biraa battaluma sana gargaarsa hatattamaa waamuu qaba; afaan keessan keessas homaa kaa’uu hin qabu.

In Amharic:

ዝቅተኛ (ከዒላማው በታች)

የደምዎ የስኳር መጠን {triggered.value} mg/dL ሲሆን ከዒላማዎ በታች ነው። ንቁ ከሆኑና መዋጥ ከቻሉ አሁኑኑ 15 ግራም ፈጥኖ የሚሠራ ስኳር (ለምሳሌ ግማሽ ኩባያ ጭማቂ ወይም ስኳር ያለው ለስላሳ መጠጥ) ይውሰዱ፤ ከ15 ደቂቃ በኋላ እንደገና ይመርምሩ። አሁንም ከ70 mg/dL በታች ከሆነ ደግመው ይውሰዱ። ከተስተካከለ በኋላ ምግብ ወይም መክሰስ ይብሉ። ግራ ከተጋቡ፣ ራስዎን ሊስቱ ከሆነ፣ የሚያንቀጠቅጥዎ ከሆነ ወይም መዋጥ ካልቻሉ ሌላ ሰው ወዲያውኑ የድንገተኛ ሕክምና እርዳታ መጥራት አለበት፤ በአፍዎም ውስጥ ምንም ነገር መደረግ የለበትም።""",
                severity="urgent",
                category="critical_low",
                action=ACTIONS["critical_low"],
            )
    return None


def _check_missed_meds(patient_id, db, now) -> Alert | None:
    cutoff = now - timedelta(days=2)
    meds = db.query(Medication).filter(
        Medication.patient_id == patient_id,
        Medication.created_at >= cutoff,
    ).all()
    for med in meds:
        if med.taken_today is not None and med.taken_today is False:
            existing = db.query(Alert).filter(
                Alert.patient_id == patient_id,
                Alert.category == "missed_meds",
                Alert.created_at >= now - timedelta(days=1),
            ).first()
            if not existing:
                return Alert(
                    patient_id=patient_id,
                    title=f"Missed medication: {med.name}",
                    body=f"You have not taken {med.name} {med.dose} for 2+ days. Take your next dose as soon as you remember unless it is almost time for the next one. Do not double-dose. If side effects are causing you to skip, speak with your doctor about alternative options.",
                    severity="warning",
                    category="missed_meds",
                    action=ACTIONS["missed_meds"],
                )
    return None


def _check_chest_pain(patient_id, db, now) -> Alert | None:
    recent = db.query(SymptomLog).filter(
        SymptomLog.patient_id == patient_id,
        SymptomLog.timestamp >= now - timedelta(hours=24),
        SymptomLog.name.ilike("%chest%"),
    ).first()
    if recent:
        existing = db.query(Alert).filter(
            Alert.patient_id == patient_id,
            Alert.category == "chest_pain",
            Alert.created_at >= now - timedelta(days=1),
        ).first()
        if not existing:
            return Alert(
                patient_id=patient_id,
                title="Chest pain reported",
                body="You reported chest pain in your symptom log. Chest pain can be a sign of a heart problem, especially in people with diabetes. Do not wait — seek emergency medical evaluation immediately. Call your local emergency number.",
                severity="urgent",
                category="chest_pain",
                action=ACTIONS["chest_pain"],
            )
    return None
