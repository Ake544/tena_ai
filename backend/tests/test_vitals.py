import uuid
from datetime import datetime, timedelta, timezone

import pytest


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _parse_iso(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


class TestLogVitals:
    def test_log_all_vitals(self, client, auth_header):
        response = client.post("/vitals/log", json={
            "measured_at": _now_iso(),
            "systolic": 120,
            "diastolic": 80,
            "heart_rate": 72,
            "temperature_c": 36.8,
            "respiratory_rate": 16,
            "spo2": 98,
        }, headers=auth_header)
        assert response.status_code == 201
        data = response.json()
        assert data["systolic"] == 120
        assert data["diastolic"] == 80
        assert data["heart_rate"] == 72
        assert data["temperature_c"] == 36.8
        assert data["respiratory_rate"] == 16
        assert data["spo2"] == 98
        assert "id" in data

    def test_log_single_measurement(self, client, auth_header):
        response = client.post("/vitals/log", json={"heart_rate": 68}, headers=auth_header)
        assert response.status_code == 201
        data = response.json()
        assert data["heart_rate"] == 68
        assert data["systolic"] is None
        assert data["measured_at"] is not None

    def test_log_no_auth(self, client):
        response = client.post("/vitals/log", json={"heart_rate": 68})
        assert response.status_code == 422

    def test_log_requires_at_least_one_measurement(self, client, auth_header):
        response = client.post("/vitals/log", json={}, headers=auth_header)
        assert response.status_code == 422

    def test_log_requires_both_blood_pressure_values(self, client, auth_header):
        response = client.post("/vitals/log", json={"systolic": 120}, headers=auth_header)
        assert response.status_code == 422
        response = client.post("/vitals/log", json={"diastolic": 80}, headers=auth_header)
        assert response.status_code == 422

    def test_log_rejects_systolic_not_above_diastolic(self, client, auth_header):
        response = client.post("/vitals/log", json={"systolic": 80, "diastolic": 80}, headers=auth_header)
        assert response.status_code == 422
        response = client.post("/vitals/log", json={"systolic": 70, "diastolic": 90}, headers=auth_header)
        assert response.status_code == 422

    @pytest.mark.parametrize("payload", [
        {"systolic": 49, "diastolic": 30},
        {"systolic": 301, "diastolic": 120},
        {"systolic": 120, "diastolic": 29},
        {"systolic": 220, "diastolic": 201},
        {"heart_rate": 19},
        {"heart_rate": 251},
        {"temperature_c": 29.9},
        {"temperature_c": 45.1},
        {"respiratory_rate": 3},
        {"respiratory_rate": 81},
        {"spo2": 49},
        {"spo2": 101},
    ])
    def test_log_rejects_out_of_range_values(self, client, auth_header, payload):
        response = client.post("/vitals/log", json=payload, headers=auth_header)
        assert response.status_code == 422

    def test_log_clamps_future_timestamp(self, client, auth_header):
        future = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
        before = datetime.now(timezone.utc)
        response = client.post("/vitals/log", json={
            "heart_rate": 72,
            "measured_at": future,
        }, headers=auth_header)
        assert response.status_code == 201
        measured = _parse_iso(response.json()["measured_at"])
        after = datetime.now(timezone.utc)
        assert before - timedelta(seconds=1) <= measured <= after + timedelta(seconds=1)


class TestVitalsHistory:
    def test_history_empty(self, client, auth_header):
        response = client.get("/vitals/history", headers=auth_header)
        assert response.status_code == 200
        assert response.json() == []

    def test_history_no_auth(self, client):
        response = client.get("/vitals/history")
        assert response.status_code == 422

    def test_history_newest_first_and_only_current_patient(self, client, auth_header, db, verified_user):
        from app.models.patient import Patient
        from app.models.vital import VitalSign
        from app.core.security import hash_password

        now = datetime.now(timezone.utc)
        older = VitalSign(patient_id=verified_user.id, measured_at=now - timedelta(hours=2), heart_rate=65)
        newer = VitalSign(patient_id=verified_user.id, measured_at=now - timedelta(hours=1), heart_rate=75)
        other = Patient(
            full_name="Other User",
            email="other-vitals@example.com",
            password_hash=hash_password("TestPass123!"),
            email_verified=True,
            language="en",
            timezone="Africa/Addis_Ababa",
        )
        db.add_all([older, other])
        db.commit()
        other_vital = VitalSign(patient_id=other.id, measured_at=now, heart_rate=99)
        db.add_all([newer, other_vital])
        db.commit()

        response = client.get("/vitals/history", headers=auth_header)
        assert response.status_code == 200
        data = response.json()
        assert [item["heart_rate"] for item in data] == [75, 65]

    def test_history_days_filter(self, client, auth_header, db, verified_user):
        from app.models.vital import VitalSign

        now = datetime.now(timezone.utc)
        db.add(VitalSign(patient_id=verified_user.id, measured_at=now - timedelta(days=10), heart_rate=70))
        db.add(VitalSign(patient_id=verified_user.id, measured_at=now - timedelta(hours=2), heart_rate=80))
        db.commit()

        response = client.get("/vitals/history?days=7", headers=auth_header)
        assert response.status_code == 200
        assert [item["heart_rate"] for item in response.json()] == [80]

    def test_history_invalid_days(self, client, auth_header):
        response = client.get("/vitals/history?days=400", headers=auth_header)
        assert response.status_code == 422


class TestUpdateVital:
    def _create(self, client, auth_header, **extra):
        payload = {"systolic": 120, "diastolic": 80, "heart_rate": 72}
        payload.update(extra)
        response = client.post("/vitals/log", json=payload, headers=auth_header)
        assert response.status_code == 201
        return response.json()["id"]

    def test_update_partial_fields(self, client, auth_header):
        vital_id = self._create(client, auth_header)
        response = client.put(f"/vitals/{vital_id}", json={
            "spo2": 97,
            "temperature_c": 37.1,
        }, headers=auth_header)
        assert response.status_code == 200
        data = response.json()
        assert data["systolic"] == 120
        assert data["diastolic"] == 80
        assert data["spo2"] == 97
        assert data["temperature_c"] == 37.1

    def test_update_can_clear_optional_field(self, client, auth_header):
        vital_id = self._create(client, auth_header)
        response = client.put(f"/vitals/{vital_id}", json={"heart_rate": None}, headers=auth_header)
        assert response.status_code == 200
        assert response.json()["heart_rate"] is None
        assert response.json()["systolic"] == 120

    def test_update_rejects_breaking_blood_pressure_pair(self, client, auth_header):
        vital_id = self._create(client, auth_header)
        response = client.put(f"/vitals/{vital_id}", json={"diastolic": 130}, headers=auth_header)
        assert response.status_code == 400
        assert "Systolic" in response.json()["detail"]

        response = client.put(f"/vitals/{vital_id}", json={"diastolic": None}, headers=auth_header)
        assert response.status_code == 400

    def test_update_rejects_clearing_every_measurement(self, client, auth_header):
        response = client.post("/vitals/log", json={"heart_rate": 72}, headers=auth_header)
        vital_id = response.json()["id"]
        response = client.put(f"/vitals/{vital_id}", json={"heart_rate": None}, headers=auth_header)
        assert response.status_code == 400

    def test_update_rejects_empty_payload(self, client, auth_header):
        vital_id = self._create(client, auth_header)
        response = client.put(f"/vitals/{vital_id}", json={}, headers=auth_header)
        assert response.status_code == 400

    def test_update_rejects_out_of_range(self, client, auth_header):
        vital_id = self._create(client, auth_header)
        response = client.put(f"/vitals/{vital_id}", json={"spo2": 101}, headers=auth_header)
        assert response.status_code == 422

    def test_update_not_found(self, client, auth_header):
        response = client.put(f"/vitals/{uuid.uuid4()}", json={"heart_rate": 70}, headers=auth_header)
        assert response.status_code == 404

    def test_update_invalid_id(self, client, auth_header):
        response = client.put("/vitals/not-a-uuid", json={"heart_rate": 70}, headers=auth_header)
        assert response.status_code == 422

    def test_update_other_patients_vital_not_found(self, client, auth_header, db):
        from app.core.security import hash_password
        from app.models.patient import Patient
        from app.models.vital import VitalSign

        other = Patient(
            full_name="Other User",
            email="other-update-vitals@example.com",
            password_hash=hash_password("TestPass123!"),
            email_verified=True,
            language="en",
            timezone="Africa/Addis_Ababa",
        )
        db.add(other)
        db.commit()
        vital = VitalSign(
            patient_id=other.id,
            measured_at=datetime.now(timezone.utc),
            heart_rate=66,
        )
        db.add(vital)
        db.commit()
        db.refresh(vital)

        response = client.put(f"/vitals/{vital.id}", json={"heart_rate": 90}, headers=auth_header)
        assert response.status_code == 404


class TestDeleteVital:
    def test_delete_success(self, client, auth_header):
        created = client.post("/vitals/log", json={"heart_rate": 72}, headers=auth_header).json()
        response = client.delete(f"/vitals/{created['id']}", headers=auth_header)
        assert response.status_code == 204

        history = client.get("/vitals/history", headers=auth_header)
        assert history.json() == []

    def test_delete_not_found(self, client, auth_header):
        response = client.delete(f"/vitals/{uuid.uuid4()}", headers=auth_header)
        assert response.status_code == 404

    def test_delete_invalid_id(self, client, auth_header):
        response = client.delete("/vitals/not-a-uuid", headers=auth_header)
        assert response.status_code == 422

    def test_delete_other_patients_vital_not_found(self, client, auth_header, db):
        from app.core.security import hash_password
        from app.models.patient import Patient
        from app.models.vital import VitalSign

        other = Patient(
            full_name="Other User",
            email="other-delete-vitals@example.com",
            password_hash=hash_password("TestPass123!"),
            email_verified=True,
            language="en",
            timezone="Africa/Addis_Ababa",
        )
        db.add(other)
        db.commit()
        vital = VitalSign(
            patient_id=other.id,
            measured_at=datetime.now(timezone.utc),
            heart_rate=66,
        )
        db.add(vital)
        db.commit()
        db.refresh(vital)

        response = client.delete(f"/vitals/{vital.id}", headers=auth_header)
        assert response.status_code == 404
