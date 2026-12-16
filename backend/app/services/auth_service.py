import hashlib
import hmac
import logging
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Dict, Optional

from fastapi import HTTPException, status

from app.database import UserModel, UserSessionModel, db_manager
from app.schemas import AuthResponse, LoginRequest, SignupRequest, UserResponse

logger = logging.getLogger("domainflow.auth")

EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
SESSION_TTL_HOURS = 24


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt, hex_digest = stored_hash.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
        return hmac.compare_digest(dk.hex(), hex_digest)
    except ValueError:
        return False


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    def __init__(self) -> None:
        self._lock = Lock()
        self._users_by_email: Dict[str, dict] = {}
        self._users_by_id: Dict[str, dict] = {}
        self._sessions_by_token_hash: Dict[str, dict] = {}

    def reset_memory(self) -> None:
        with self._lock:
            self._users_by_email.clear()
            self._users_by_id.clear()
            self._sessions_by_token_hash.clear()

    def signup(self, payload: SignupRequest) -> AuthResponse:
        email = payload.email.strip().lower()
        full_name = payload.full_name.strip()

        if not EMAIL_RE.match(email):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter a valid email address.",
            )
        if len(full_name) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Full name must be at least 2 characters.",
            )

        pw_hash = _hash_password(payload.password)
        now = datetime.now(timezone.utc)
        user_id = uuid.uuid4()

        session = db_manager.get_session()
        if session is not None:
            try:
                existing = session.query(UserModel).filter(UserModel.email == email).first()
                if existing:
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="An account with this email already exists.",
                    )
                user_row = UserModel(
                    id=user_id,
                    full_name=full_name,
                    email=email,
                    password_hash=pw_hash,
                    role="learner",
                    created_at=now,
                    updated_at=now,
                )
                session.add(user_row)
                session.commit()
                return self._issue_session_db(
                    session,
                    UserResponse(
                        id=str(user_row.id),
                        full_name=user_row.full_name,
                        email=user_row.email,
                        role=user_row.role,
                        created_at=user_row.created_at,
                    ),
                )
            except HTTPException:
                session.rollback()
                raise
            except Exception as exc:
                session.rollback()
                logger.warning("DB signup failed (%s); falling back to local memory.", exc)
            finally:
                session.close()

        with self._lock:
            if email in self._users_by_email:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this email already exists.",
                )
            user_dict = {
                "id": str(user_id),
                "full_name": full_name,
                "email": email,
                "password_hash": pw_hash,
                "role": "learner",
                "created_at": now,
            }
            self._users_by_email[email] = user_dict
            self._users_by_id[str(user_id)] = user_dict

        return self._issue_session_memory(user_dict)

    def login(self, payload: LoginRequest) -> AuthResponse:
        email = payload.email.strip().lower()
        if not EMAIL_RE.match(email):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )

        session = db_manager.get_session()
        if session is not None:
            try:
                user_row = session.query(UserModel).filter(UserModel.email == email).first()
                if not user_row or not _verify_password(payload.password, user_row.password_hash):
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Invalid email or password.",
                    )
                return self._issue_session_db(
                    session,
                    UserResponse(
                        id=str(user_row.id),
                        full_name=user_row.full_name,
                        email=user_row.email,
                        role=user_row.role,
                        created_at=user_row.created_at,
                    ),
                )
            except HTTPException:
                raise
            except Exception as exc:
                logger.warning("DB login failed (%s); checking local memory.", exc)
            finally:
                session.close()

        with self._lock:
            user_dict = self._users_by_email.get(email)
            if not user_dict or not _verify_password(payload.password, user_dict["password_hash"]):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid email or password.",
                )

        return self._issue_session_memory(user_dict)

    def get_current_user(self, token: str) -> UserResponse:
        token_hash = _hash_token(token)
        now = datetime.now(timezone.utc)

        session = db_manager.get_session()
        if session is not None:
            try:
                sess_row = (
                    session.query(UserSessionModel)
                    .filter(UserSessionModel.token_hash == token_hash)
                    .first()
                )
                if not sess_row or sess_row.expires_at <= now:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session expired or invalid.",
                    )
                user_row = session.query(UserModel).filter(UserModel.id == sess_row.user_id).first()
                if not user_row:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="User account not found.",
                    )
                return UserResponse(
                    id=str(user_row.id),
                    full_name=user_row.full_name,
                    email=user_row.email,
                    role=user_row.role,
                    created_at=user_row.created_at,
                )
            except HTTPException:
                raise
            except Exception as exc:
                logger.warning("DB session lookup failed (%s); checking memory.", exc)
            finally:
                session.close()

        with self._lock:
            sess = self._sessions_by_token_hash.get(token_hash)
            if not sess or sess["expires_at"] <= now:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Session expired or invalid.",
                )
            user_dict = self._users_by_id.get(sess["user_id"])
            if not user_dict:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User account not found.",
                )
            return UserResponse(
                id=user_dict["id"],
                full_name=user_dict["full_name"],
                email=user_dict["email"],
                role=user_dict["role"],
                created_at=user_dict["created_at"],
            )

    def logout(self, token: str) -> None:
        token_hash = _hash_token(token)
        session = db_manager.get_session()
        if session is not None:
            try:
                session.query(UserSessionModel).filter(
                    UserSessionModel.token_hash == token_hash
                ).delete()
                session.commit()
            except Exception as exc:
                session.rollback()
                logger.warning("DB logout failed (%s).", exc)
            finally:
                session.close()

        with self._lock:
            self._sessions_by_token_hash.pop(token_hash, None)

    def _issue_session_db(self, db_session, user: UserResponse) -> AuthResponse:
        raw_token = secrets.token_urlsafe(32)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(hours=SESSION_TTL_HOURS)
        db_session.add(
            UserSessionModel(
                user_id=uuid.UUID(user.id),
                token_hash=_hash_token(raw_token),
                expires_at=expires_at,
                created_at=now,
            )
        )
        db_session.commit()
        return AuthResponse(access_token=raw_token, expires_at=expires_at, user=user)

    def _issue_session_memory(self, user_dict: dict) -> AuthResponse:
        raw_token = secrets.token_urlsafe(32)
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(hours=SESSION_TTL_HOURS)
        with self._lock:
            self._sessions_by_token_hash[_hash_token(raw_token)] = {
                "user_id": user_dict["id"],
                "expires_at": expires_at,
            }
        return AuthResponse(
            access_token=raw_token,
            expires_at=expires_at,
            user=UserResponse(
                id=user_dict["id"],
                full_name=user_dict["full_name"],
                email=user_dict["email"],
                role=user_dict["role"],
                created_at=user_dict["created_at"],
            ),
        )


auth_service = AuthService()
