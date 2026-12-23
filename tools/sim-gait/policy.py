#!/usr/bin/env python3
"""The authors' trained walking policy (ONNX) -> the raw weights that sim/core/policy.js reads.

    pip install onnx
    python -I tools/sim-gait/policy.py policy_humanoid_legs.onnx sim/models/bhl/policy.bin

bhl: checkpoints/policy_humanoid_legs.onnx of https://github.com/HybridRobotics/Berkeley-Humanoid-Lite (MIT), numbers of
meta.gait.policy from configs/policy_humanoid_legs.yaml. Only a plain stack of Gemm and ELU is accepted.
"""
import sys
import numpy as np
import onnx
from onnx import numpy_helper

graph = onnx.load(sys.argv[1]).graph
weights = {i.name: numpy_helper.to_array(i) for i in graph.initializer}
ops = [n.op_type for n in graph.node]
if ops != (["Gemm", "Elu"] * len(ops))[:len(ops)] or ops[-1] != "Gemm":
    sys.exit(f"not a stack of Gemm and ELU: {ops}")
out, sizes = [], []
for n in graph.node:
    attr = {a.name: onnx.helper.get_attribute_value(a) for a in n.attribute}
    if n.op_type == "Elu":
        if attr.get("alpha", 1.0) != 1.0:
            sys.exit("ELU with alpha 1 only")
        continue
    if attr.get("transB") != 1 or attr.get("alpha", 1.0) != 1.0 or attr.get("beta", 1.0) != 1.0:
        sys.exit("Gemm with transB = 1 only")
    w, b = weights[n.input[1]], weights[n.input[2]]
    sizes = sizes or [w.shape[1]]
    sizes.append(w.shape[0])
    out += [w.astype("<f4").tobytes(), b.astype("<f4").tobytes()]
with open(sys.argv[2], "wb") as f:
    f.write(b"".join(out))
print("layers", sizes, "bytes", sum(map(len, out)))
