from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from models.engine import engine


@asynccontextmanager
async def lifespan(_app: FastAPI):
    engine.train_all()
    yield


app = FastAPI(title="SmartBite AI Service", version="1.0.0", lifespan=lifespan)


@app.get("/health")
def health():
    return {
        "ok": True,
        "waitModelReady": engine.wait_model is not None,
        "waitMetrics": engine.wait_metrics,
        "forecastMetrics": engine.forecast_metrics,
    }


@app.get("/wait")
def wait(outlet_id: str = "outlet-zc", prep_weight: float = 1.1):
    return engine.predict_wait(outlet_id, prep_weight)


@app.get("/forecast")
def forecast(outlet_id: Optional[str] = None, hours: int = 3):
    return engine.forecast(outlet_id, hours)


@app.get("/slots")
def slots(outlet_id: str = "outlet-zc", timing_id: Optional[str] = None):
    return engine.optimize_slots(outlet_id, timing_id)


@app.post("/retrain")
def retrain():
    return engine.train_all()
