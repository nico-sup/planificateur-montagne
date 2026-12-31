// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "UpfarMoteur",
    platforms: [.iOS(.v16)],
    products: [.library(name: "UpfarMoteur", targets: ["UpfarMoteurPlugin"])],
    dependencies: [.package(url: "https://github.com/ionic-team/capacitor.git", from: "9.0.0")],
    targets: [
        // Fabriqué depuis partage/ par moteur/fabriquer-ios.sh, sur un Mac.
        .binaryTarget(name: "MoteurPartage", path: "ios/MoteurPartage.xcframework"),
        .target(name: "UpfarMoteurPlugin", dependencies: [.product(name: "Capacitor", package: "capacitor"), "MoteurPartage"], path: "ios/Sources/UpfarMoteurPlugin")
    ]
)
