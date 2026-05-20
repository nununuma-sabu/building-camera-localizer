#!/usr/bin/env python3
"""Convert a COLMAP sparse text model into viewer-friendly JSON."""

from __future__ import annotations

import argparse
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Iterable


@dataclass(frozen=True)
class Camera:
    camera_id: int
    model: str
    width: int
    height: int
    params: list[float]


@dataclass(frozen=True)
class ImagePose:
    image_id: int
    qvec: list[float]
    tvec: list[float]
    camera_id: int
    name: str
    camera_center: list[float]


@dataclass(frozen=True)
class Point3D:
    point3D_id: int
    xyz: list[float]
    rgb: list[int]
    error: float


def data_lines(path: Path) -> Iterable[str]:
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            stripped = line.strip()
            if stripped and not stripped.startswith("#"):
                yield stripped


def qvec_to_rotmat(qvec: list[float]) -> list[list[float]]:
    qw, qx, qy, qz = qvec
    return [
        [
            1.0 - 2.0 * qy * qy - 2.0 * qz * qz,
            2.0 * qx * qy - 2.0 * qw * qz,
            2.0 * qz * qx + 2.0 * qw * qy,
        ],
        [
            2.0 * qx * qy + 2.0 * qw * qz,
            1.0 - 2.0 * qx * qx - 2.0 * qz * qz,
            2.0 * qy * qz - 2.0 * qw * qx,
        ],
        [
            2.0 * qz * qx - 2.0 * qw * qy,
            2.0 * qy * qz + 2.0 * qw * qx,
            1.0 - 2.0 * qx * qx - 2.0 * qy * qy,
        ],
    ]


def camera_center_from_pose(qvec: list[float], tvec: list[float]) -> list[float]:
    rot = qvec_to_rotmat(qvec)
    return [
        -(rot[0][axis] * tvec[0] + rot[1][axis] * tvec[1] + rot[2][axis] * tvec[2])
        for axis in range(3)
    ]


def parse_cameras(path: Path) -> list[Camera]:
    cameras: list[Camera] = []
    for line in data_lines(path):
        parts = line.split()
        cameras.append(
            Camera(
                camera_id=int(parts[0]),
                model=parts[1],
                width=int(parts[2]),
                height=int(parts[3]),
                params=[float(value) for value in parts[4:]],
            )
        )
    return cameras


def parse_images(path: Path) -> list[ImagePose]:
    images: list[ImagePose] = []
    lines = list(data_lines(path))
    for index in range(0, len(lines), 2):
        pose_parts = lines[index].split()
        qvec = [float(value) for value in pose_parts[1:5]]
        tvec = [float(value) for value in pose_parts[5:8]]
        images.append(
            ImagePose(
                image_id=int(pose_parts[0]),
                qvec=qvec,
                tvec=tvec,
                camera_id=int(pose_parts[8]),
                name=" ".join(pose_parts[9:]),
                camera_center=camera_center_from_pose(qvec, tvec),
            )
        )
    return images


def parse_points3d(path: Path) -> list[Point3D]:
    points: list[Point3D] = []
    if not path.exists():
        return points

    for line in data_lines(path):
        parts = line.split()
        points.append(
            Point3D(
                point3D_id=int(parts[0]),
                xyz=[float(value) for value in parts[1:4]],
                rgb=[int(value) for value in parts[4:7]],
                error=float(parts[7]),
            )
        )
    return points


def convert_model(model_dir: Path) -> dict:
    cameras = parse_cameras(model_dir / "cameras.txt")
    images = parse_images(model_dir / "images.txt")
    points = parse_points3d(model_dir / "points3D.txt")
    return {
        "cameras": [asdict(camera) for camera in cameras],
        "images": [asdict(image) for image in images],
        "points3D": [asdict(point) for point in points],
    }


def write_json(payload: dict, output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Convert COLMAP cameras/images/points3D text files to JSON."
    )
    parser.add_argument("model_dir", type=Path, help="Directory with COLMAP text files.")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("outputs/colmap_model.json"),
        help="Path for the exported JSON file.",
    )
    return parser


def main() -> None:
    args = build_parser().parse_args()
    payload = convert_model(args.model_dir)
    write_json(payload, args.output)
    print(
        "Exported "
        f"{len(payload['images'])} images and {len(payload['points3D'])} points "
        f"to {args.output}"
    )


if __name__ == "__main__":
    main()
