# building-camera-localizer

同一の建造物を異なる位置から撮影した複数画像をもとに、各画像の撮影カメラ位置・向きを推定し、3D上で可視化するためのプロジェクトです。

最初のマイルストーンは小さく切っています。

1. COLMAPでStructure from Motionを実行する
2. COLMAPのsparse text出力を読む
   - `cameras.txt`
   - `images.txt`
   - `points3D.txt`
3. 各画像の姿勢からワールド座標系のカメラ中心を計算する
4. カメラ位置と疎な点群を、ビューアで扱いやすいJSONとして出力する

COLMAPの画像姿勢は次の形式です。

```text
X_cam = R * X_world + t
```

このとき、ワールド座標系でのカメラ中心は次の式で求められます。

```text
C = -R^T * t
```

## 使うデータセット

最初は自前撮影ではなく、COLMAPで動作確認しやすい既存データセットから始めます。

候補は次の通りです。

- COLMAP South Building
- COLMAP Gerrard Hall / Person Hall
- Fountain-P11

まずは `COLMAP South Building` を第一候補にします。建物を複数視点から撮影した画像群なので、このプロジェクトのMVPに合っています。

この段階で目指すのは、緯度経度のような絶対位置ではなく、復元された建物と各写真の相対的な位置関係です。

絶対位置まで出したい場合は、次のような追加情報が必要になります。

- GPS
- 既知の距離
- 地図上の基準点
- ジオリファレンス済みの3Dモデル
- ARCore / ARKitなどの位置情報

## リポジトリ構成

```text
building-camera-localizer/
├── scripts/
│   └── colmap_to_json.py
├── tests/
│   ├── fixtures/
│   │   └── colmap_text_model/
│   └── test_colmap_to_json.py
├── web/
│   ├── viewer.html
│   ├── viewer.js
│   └── styles.css
└── README.md
```

## 使い方

COLMAPの再構成結果をtext形式でエクスポートしたあと、次のコマンドを実行します。

```bash
python3 scripts/colmap_to_json.py path/to/sparse_text_model --output outputs/model.json
```

出力JSONには次の情報が含まれます。

- `cameras`: `cameras.txt` 由来のカメラ内部パラメータ
- `images`: 画像名、クォータニオン、並進ベクトル、計算済みカメラ中心
- `points3D`: 疎な3D点群、RGB、再投影誤差

## COLMAPの導入

まずはCLIで `colmap` が実行できる状態を作ります。

```bash
colmap --help
```

### Ubuntu / WSL

最初はOSパッケージ版で十分です。

```bash
sudo apt update
sudo apt install -y colmap
colmap --help
```

Linuxのディストリビューション標準パッケージはCUDA非対応の場合があります。GPU/CUDAを使って高速化したい場合は、COLMAP公式ドキュメントの手順に沿ってソースビルドするか、公式Dockerイメージを使います。

### macOS

Homebrewを使います。

```bash
brew install colmap
colmap --help
```

### Docker

ローカル環境を汚したくない場合や、CUDA環境を切り分けたい場合はDockerを使います。

```bash
docker pull colmap/colmap
docker run --rm colmap/colmap colmap --help
```

GPUを使う場合は、NVIDIA Container ToolkitなどのCUDA対応Docker環境が必要です。

### 参考

- [COLMAP Installation](https://colmap.github.io/install.html)
- [COLMAP GitHub repository](https://github.com/colmap/colmap)
- [COLMAP Docker image](https://hub.docker.com/r/colmap/colmap)

## ビューア

`web/viewer.html` をブラウザで開くと、変換済みJSONを読み込んで点群とカメラ位置を確認できます。

```text
web/viewer.html
```

ビューアでは次の操作ができます。

- JSONファイルを選択する
- 点群とカメラ位置を表示する
- Perspective / Top / Front / Sideを切り替える
- Zoom、Yaw、Pitchを調整する

## 開発

テストはPython標準ライブラリの`unittest`で実行できます。

```bash
python3 -m unittest discover -s tests
```
