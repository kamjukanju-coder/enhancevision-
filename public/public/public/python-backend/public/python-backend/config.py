import os

class Config:
    HOST = os.getenv("HOST", "127.0.0.1")
    PORT = int(os.getenv("PORT", "5000"))
    DEBUG = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    UPLOAD_FOLDER = os.getenv("UPLOAD_FOLDER", "static/uploads")
    RESULT_FOLDER = os.getenv("RESULT_FOLDER", "static/results")
    MAX_CONTENT_LENGTH = 25 * 1024 * 1024  # 25 MB
    MODEL_NAME = os.getenv("MODEL_NAME", "RealESRGAN_x4plus")
    SCALE = int(os.getenv("SCALE", "4"))
    TILE_SIZE = int(os.getenv("TILE_SIZE", "400"))
    GPU_ID = int(os.getenv("GPU_ID", "0"))  # -1 forces CPU
    
