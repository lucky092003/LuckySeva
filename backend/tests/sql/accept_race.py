"""Run only on the disposable migration test database with psql connection env vars."""
import os
import subprocess
import time
from uuid import uuid4

PSQL = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]


def sql(statement):
    return subprocess.check_output(PSQL + ["-c", statement], text=True, timeout=15).strip()


def main():
    job, partner, other = uuid4(), uuid4(), uuid4()
    app = f"accept-{job}"
    sql(f"""
        INSERT INTO professionals(id, name, category_slug, kyc_status, accepting_jobs) VALUES
          ('{partner}', 'Race A', 'plumber', 'approved', true),
          ('{other}', 'Race B', 'plumber', 'approved', true);
        INSERT INTO bookings(id, customer_name, customer_phone, customer_address, service_name,
                             professional_name, scheduled_date, scheduled_time, status)
          VALUES ('{job}', 'QA', '9000000100', 'QA', 'Repair', 'Auto', current_date+1, '10:00', 'confirmed');
    """)
    try:
        with subprocess.Popen(PSQL, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as decline:
            decline.stdin.write(f"BEGIN; SELECT pg_backend_pid(), decline_provider_booking('{job}', '{partner}', now());\n")
            decline.stdin.flush()
            pid, result = decline.stdout.readline().strip().split("|")
            assert result == "t"
            accept = f"SELECT accept_provider_booking('{job}', '{partner}', NULL, NULL) IS NULL"
            with subprocess.Popen(PSQL + ["-c", accept], stdout=subprocess.PIPE, text=True,
                                  env={**os.environ, "PGAPPNAME": app, "PGOPTIONS": "-c statement_timeout=20000"}) as attempt:
                try:
                    until = time.monotonic() + 10
                    while sql(f"SELECT {int(pid)} = ANY(pg_blocking_pids(pid)) FROM pg_stat_activity "
                              f"WHERE application_name = '{app}'") != "t":
                        if attempt.poll() is not None or time.monotonic() >= until:
                            raise AssertionError("accept did not wait for decline")
                        time.sleep(0.05)
                finally:
                    decline.communicate("COMMIT;\n", timeout=10)
                assert decline.returncode == 0
                output, _ = attempt.communicate(timeout=10)
                assert attempt.returncode == 0 and output.strip() == "t", "declined job was accepted"
        assert sql(f"SELECT status = 'confirmed' AND professional_id IS NULL FROM bookings WHERE id = '{job}'") == "t"
        assert sql(f"SELECT accept_provider_booking('{job}', '{other}', NULL, NULL)->>'professional_id'") == str(other)
        print("PASS: decline commits first, only another provider can accept")
    finally:
        sql(f"DELETE FROM bookings WHERE id = '{job}'; DELETE FROM professionals WHERE id IN ('{partner}', '{other}')")


if __name__ == "__main__":
    main()
