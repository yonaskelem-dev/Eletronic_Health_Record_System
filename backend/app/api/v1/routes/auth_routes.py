from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status

from app.core.security import verify_password
from app.dependencies import create_session, get_current_user, sessions
from app.models.user import User
from app.schemas.auth import LoginRequest, UserRead
from app.db.session import SessionLocal
from app.core.config import settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=UserRead)
def login(payload: LoginRequest, response: Response):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == payload.username, User.is_active.is_(True)).first()
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
        token = create_session(user.username)
        response.set_cookie(
            settings.cookie_name,
            token,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
        )
        db.expunge(user)
        return user
    finally:
        db.close()


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, ehr_session: str | None = Cookie(default=None, alias=settings.cookie_name)):
    if ehr_session:
        sessions.pop(ehr_session, None)
    response.delete_cookie(settings.cookie_name)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)):
    return user
