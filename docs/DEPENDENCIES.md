# Dependencies

`dependencies.json` lists runtime and model versions, licenses, and asset paths. `scripts/setup-assets.ps1` downloads ONNX Runtime Web 1.22.0 at versioned URLs and verifies both model files against their expected sizes and SHA-256 hashes.
The generated `dist/index.html` embeds ONNX Runtime Web, YuNet, and SFace INT8; it does not fetch them at runtime.
The `blob:` connect source loads the embedded ONNX Runtime WASM payload. YuNet 2026may is distributed under MIT and SFace 2021dec INT8 under Apache-2.0. The offline third-party notices include model-specific licenses and the upstream runtime notices. [Third-party notices](../THIRD_PARTY_NOTICES.md)

## SFace input preparation

The OpenCV Zoo SFace INT8 model declares 144 fixed weights as overridable inputs. The app only supplies the image (`data`). ONNX Runtime warns once per duplicate because it cannot assume those weights are constant.

`scripts/prepare-sface.ps1` checks the upstream SHA-256 and writes a separate `.static.onnx` file for development and distribution. It removes the duplicate input declarations, retaining all 350 initializers, nodes and outputs. Both the cached copy and the generated model must match a known SHA-256. The original `assets/face_recognition_sface_2021dec_int8.onnx` is preserved.

The PowerShell reader handles only the protobuf field types used by this pinned model. When changing the model, review the inputs and verify the result independently before updating the hashes. The following reference check uses `onnx==1.19.1`. The normal build needs no Python installation.

```python
from pathlib import Path
import onnx

source = Path("assets/face_recognition_sface_2021dec_int8.onnx")
model = onnx.load(source)
assert model.ir_version >= 4
graph = model.graph
weights = {item.name for item in graph.initializer}
keep = [item for item in graph.input if item.name not in weights]
assert len(weights) == 350 and len(graph.input) - len(keep) == 144
assert [item.name for item in keep] == ["data"]
del graph.input[:]
graph.input.extend(keep)
onnx.checker.check_model(model)
assert model.SerializeToString() == source.with_suffix(".static.onnx").read_bytes()
```
