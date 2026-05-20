import importlib.util
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT_PATH = ROOT / "scripts" / "colmap_to_json.py"
FIXTURE_DIR = ROOT / "tests" / "fixtures" / "colmap_text_model"


spec = importlib.util.spec_from_file_location("colmap_to_json", SCRIPT_PATH)
colmap_to_json = importlib.util.module_from_spec(spec)
sys.modules["colmap_to_json"] = colmap_to_json
spec.loader.exec_module(colmap_to_json)


class ColmapToJsonTest(unittest.TestCase):
    def test_camera_center_uses_negative_transpose_rotation_times_translation(self):
        center = colmap_to_json.camera_center_from_pose([1.0, 0.0, 0.0, 0.0], [1.0, 2.0, 3.0])
        self.assertEqual(center, [-1.0, -2.0, -3.0])

    def test_convert_model_reads_colmap_text_files(self):
        payload = colmap_to_json.convert_model(FIXTURE_DIR)

        self.assertEqual(len(payload["cameras"]), 1)
        self.assertEqual(len(payload["images"]), 2)
        self.assertEqual(len(payload["points3D"]), 1)
        self.assertEqual(payload["images"][0]["name"], "image_001.jpg")
        self.assertEqual(payload["images"][0]["camera_center"], [-1.0, -2.0, -3.0])
        self.assertEqual(payload["points3D"][0]["rgb"], [255, 128, 0])


if __name__ == "__main__":
    unittest.main()
