from fastapi import APIRouter

from app.api.v1.routes import auth_routes, dashboard_routes, doctor_routes, patient_routes, visit_routes

api_router = APIRouter()
api_router.include_router(auth_routes.router)
api_router.include_router(dashboard_routes.router)
api_router.include_router(doctor_routes.router)
api_router.include_router(patient_routes.router)
api_router.include_router(visit_routes.router)
