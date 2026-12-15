from __future__ import annotations

import argparse
import getpass
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from app.services import auth_service
from app.utils import ApiError


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Bootstrap an initial Sakharkar Vision Care admin account."
    )
    parser.add_argument("--full-name", help="Admin full name")
    parser.add_argument("--email", help="Admin email address")
    parser.add_argument("--phone", help="Admin phone number (10-15 digits)")
    args = parser.parse_args()

    full_name = (args.full_name or os.getenv("ADMIN_FULL_NAME") or "").strip()
    if not full_name:
        full_name = input("Admin Full Name: ").strip()

    email = (args.email or os.getenv("ADMIN_EMAIL") or "").strip()
    if not email:
        email = input("Admin Email: ").strip()

    phone = (args.phone or os.getenv("ADMIN_PHONE") or "").strip()
    if not phone:
        phone = input("Admin Phone (+91 ...): ").strip()

    password = getpass.getpass("Admin Password (min 8 chars, upper/lower/number/special): ")
    confirm = getpass.getpass("Confirm Admin Password: ")
    if password != confirm:
        print("Error: Passwords do not match.", file=sys.stderr)
        return 1

    app = create_app()
    with app.app_context():
        try:
            user = auth_service.create_admin_account(
                full_name=full_name,
                email_raw=email,
                phone=phone,
                password=password,
            )
            print(f"Admin account created cleanly for {user['email']} (id: {user['id']}).")
            return 0
        except ApiError as exc:
            print(f"Failed ({exc.code}): {exc.message}", file=sys.stderr)
            if exc.field_errors:
                for field, msg in exc.field_errors.items():
                    print(f"  - {field}: {msg}", file=sys.stderr)
            return 1


if __name__ == "__main__":
    raise SystemExit(main())
