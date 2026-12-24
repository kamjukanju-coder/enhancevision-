import os, time, uuid, traceback
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

from config import Config
from modules.enhancement import EnhancementEngine
from modules.evaluation import evaluate_no_reference

app = Flask(__name__)
app.config.from_object(Config)
Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
Path(app.config["RESULT_FOLDER"]).mkdir(parents=True, exist_ok=True)

engine = EnhancementEngine(
    model_name=app.config["MODEL_NAME"],
    scale=app.config["SCALE"],
    tile_size=app.config["TILE_SIZE"],
    gpu_id=app.config["GPU_ID"],
)


@app.get("/health")
def health():
    return jsonify(ok=True, device=engine.device, model=engine.model_name)


@app.post("/api/enhance")
def enhance():
    if "image" not in request.files:
        return jsonify(error="No image part in the request."), 400
    file = request.files["image"]
    if not file.filename:
        return jsonify(error="Empty filename."), 400
    if "." not in file.filename or file.filename.rsplit(".", 1)[1].lower() not in {"jpg", "jpeg", "png", "webp"}:
        return jsonify(error="Only JPG, JPEG, PNG and WEBP are supported."), 400

    scale = int(request.form.get("scale", 2))
    if scale not in (2, 4):
        return jsonify(error="Scale must be 2 or 4."), 400

    job_id = uuid.uuid4().hex[:12]
    ext = file.filename.rsplit(".", 1)[1].lower()
    input_path = Path(app.config["UPLOAD_FOLDER"]) / f"{job_id}_input.{ext}"
    file.save(input_path)

    try:
        started = time.perf_counter()
        result_path = engine.enhance(input_path, scale=scale)
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        before = evaluate_no_reference(input_path)
        after = evaluate_no_reference(result_path)
        return jsonify(
            job_id=job_id,
            original_dimensions=before["dimensions"],
            enhanced_dimensions=after["dimensions"],
            original_size_bytes=input_path.stat().st_size,
            enhanced_size_bytes=result_path.stat().st_size,
            processing_time_ms=elapsed_ms,
            no_reference=after,
            note="PSNR/SSIM require a ground-truth HR reference and are not reported for single-image uploads.",
            result_url=f"/results/{result_path.name}",
        )
    except Exception:
        traceback.print_exc()
        return jsonify(error="Enhancement failed on the server. Try a smaller image."), 500


@app.get("/results/<name>")
def serve_result(name):
    return send_from_directory(app.config["RESULT_FOLDER"], name, as_attachment=False)


if __name__ == "__main__":
    app.run(host=app.config["HOST"], port=app.config["PORT"], debug=app.config["DEBUG"])
    
