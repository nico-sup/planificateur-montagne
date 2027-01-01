import CoreLocation
import CoreMotion
import CryptoKit
import Foundation
import MoteurPartage
import Security
import UIKit
import UserNotifications

// L'iPhone du moteur : GPS, baromètre, fichier, trousseau et réseau. Tout passe par le fil principal.
public final class MoteurTelephone: NSObject, Telephone, CLLocationManagerDelegate {
    public static let seul = MoteurTelephone()
    private(set) lazy var moteur = Moteur(tel: self)
    var surMesure: ((String) -> Void)?, surRefus: ((Int) -> Void)?, surPartage: ((String) -> Void)?
    private var gps: CLLocationManager?, session: AnyObject?, tic: Timer?, baroNeuf = true, baroTourne = false
    private let altimetre = CMAltimeter(), mouvement = CMMotionActivityManager()
    private var fichier: FileHandle?
    private lazy var reseau: URLSession = { let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = 15; c.timeoutIntervalForResource = 30; return URLSession(configuration: c) }()

    // Au lancement de l'app, avant même la page : une activité en cours reprend tout de suite.
    public func reprendre() { if Thread.isMainThread { _ = moteur.reprendre() } else { DispatchQueue.main.async { _ = self.moteur.reprendre() } } }

    // ---- Position ----
    private func ouvrir() -> CLLocationManager {
        let m = CLLocationManager(); m.delegate = self; m.desiredAccuracy = kCLLocationAccuracyBest; m.distanceFilter = 5; m.activityType = .fitness
        m.pausesLocationUpdatesAutomatically = false; m.allowsBackgroundLocationUpdates = true; m.showsBackgroundLocationIndicator = true
        m.startUpdatingLocation(); return m
    }
    public func regler() {
        if !moteur.gpsVoulu { gps?.stopUpdatingLocation(); gps?.stopMonitoringSignificantLocationChanges(); gps = nil; tic?.invalidate(); tic = nil; fermerSession(); capteurs(); return }
        if gps == nil { gps = ouvrir(); let t = Timer(timeInterval: 30, repeats: true) { [weak self] _ in self?.battre() }; t.tolerance = 5; RunLoop.main.add(t, forMode: .common); tic = t }
        autorisation(); capteurs()
    }
    private func autorisation() {
        guard let g = gps else { return }
        switch g.authorizationStatus {
        case .notDetermined: g.requestAlwaysAuthorization()
        case .denied, .restricted: surRefus?(1)
        default:
            // Dit à l'iPhone que l'activité continue écran verrouillé. À ouvrir app affichée ; elle vaut ensuite en arrière-plan.
            if #available(iOS 17.0, *), session == nil { session = CLBackgroundActivitySession() }
            if g.authorizationStatus == .authorizedAlways, moteur.activite { g.startMonitoringSignificantLocationChanges() } // app fermée par l'iPhone : le déplacement la rouvre
        }
    }
    private func fermerSession() { if #available(iOS 17.0, *) { (session as? CLBackgroundActivitySession)?.invalidate() }; session = nil }
    // Muet depuis trois minutes : une écoute neuve, ouverte avant de fermer l'ancienne, sinon l'iPhone endort l'app entre les deux.
    private func battre() { if moteur.tic() { relancer() } }
    func relancer() { guard let avant = gps else { return }; gps = ouvrir(); DispatchQueue.main.asyncAfter(deadline: .now() + 2) { avant.delegate = nil; avant.stopUpdatingLocation() } }
    public func locationManagerDidChangeAuthorization(_ m: CLLocationManager) { if m === gps, m.authorizationStatus != .notDetermined { regler() } }
    public func locationManager(_ m: CLLocationManager, didFailWithError e: Error) { if m === gps { surRefus?((e as? CLError)?.code == .denied ? 1 : 2) } }
    public func locationManager(_ m: CLLocationManager, didUpdateLocations l: [CLLocation]) {
        for x in l { // au réveil, l'iPhone en remet parfois plusieurs d'un coup : toutes comptent, à leur heure
            if let r = moteur.position(lon: x.coordinate.longitude, lat: x.coordinate.latitude, precision: x.horizontalAccuracy, alt: x.verticalAccuracy > 0 ? x.altitude : .nan, precisionV: x.verticalAccuracy > 0 ? x.verticalAccuracy : .nan, quand: Int64(x.timestamp.timeIntervalSince1970 * 1000)) { surMesure?(r.ligne()) }
        }
        if !baroTourne { capteurs() }
    }

    // ---- Baromètre et mouvement : pendant une activité seulement, et après la première position, pour ne pas poser deux questions à la fois ----
    private func capteurs() {
        let oui = moteur.activite && moteur.numero > 0; if oui == baroTourne { return }; baroTourne = oui
        if !oui { altimetre.stopRelativeAltitudeUpdates(); mouvement.stopActivityUpdates(); return }
        if CMAltimeter.isRelativeAltitudeAvailable() { baroNeuf = true; altimetre.startRelativeAltitudeUpdates(to: .main) { [weak self] d, _ in guard let s = self, let d = d else { return }; s.moteur.hauteur(m: d.relativeAltitude.doubleValue, neuf: s.baroNeuf); s.baroNeuf = false } }
        if CMMotionActivityManager.isActivityAvailable() { mouvement.startActivityUpdates(to: .main) { [weak self] a in if let a = a { self?.moteur.immobile(oui: a.stationary && a.confidence != .low) } } }
    }

    // ---- Journal : lisible et modifiable dès le premier déverrouillage après l'allumage, donc écran verrouillé aussi ----
    private lazy var dossier: URL = {
        var d = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("moteur", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        var v = URLResourceValues(); v.isExcludedFromBackup = true; try? d.setResourceValues(v); return d
    }()
    private var journal: URL { dossier.appendingPathComponent("mesures.txt") }
    public func maintenant() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }
    public func ajouterLigne(ligne: String) {
        var o = Data((ligne + "\n").utf8)
        for _ in 0..<2 {
            if fichier == nil {
                if !FileManager.default.fileExists(atPath: journal.path) { FileManager.default.createFile(atPath: journal.path, contents: nil, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]) }
                fichier = try? FileHandle(forWritingTo: journal); _ = try? fichier?.seekToEnd()
            }
            if let f = fichier, (try? f.write(contentsOf: o)) != nil { return }
            fichier = nil; o = Data(("\n" + ligne + "\n").utf8) // le fichier s'est refermé, peut-être au milieu d'une ligne : une fois de plus, sur une ligne neuve
        }
    }
    public func viderJournal() { try? fichier?.close(); fichier = nil; try? FileManager.default.removeItem(at: journal) }
    public func lireJournal() -> String { (try? String(contentsOf: journal, encoding: .utf8)) ?? "" }

    // ---- Ce qui se garde : dans un fichier, ou dans le trousseau pour ce qui ouvre le groupe ----
    private func trousseau(_ nom: String) -> [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "upfar.moteur", kSecAttrAccount as String: nom] }
    public func garder(nom: String, valeur: String, secret: Bool) {
        if secret {
            SecItemDelete(trousseau(nom) as CFDictionary); if valeur.isEmpty { return }
            var q = trousseau(nom); q[kSecValueData as String] = Data(valeur.utf8); q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly; SecItemAdd(q as CFDictionary, nil)
        } else {
            let u = dossier.appendingPathComponent(nom + ".txt"); if valeur.isEmpty { try? FileManager.default.removeItem(at: u) } else { try? Data(valeur.utf8).write(to: u, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
        }
    }
    public func lire(nom: String, secret: Bool) -> String {
        if !secret { return (try? String(contentsOf: dossier.appendingPathComponent(nom + ".txt"), encoding: .utf8)) ?? "" }
        var q = trousseau(nom); q[kSecReturnData as String] = true; var r: CFTypeRef?
        return SecItemCopyMatching(q as CFDictionary, &r) == errSecSuccess ? (r as? Data).flatMap { String(data: $0, encoding: .utf8) } ?? "" : ""
    }

    // ---- Chiffrement : le même que src/coffre.js ----
    private func cle64(_ c: String) -> SymmetricKey? { Data(base64Encoded: c.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/") + "==").map { SymmetricKey(data: $0) } }
    public func chiffrer(cle: String, contexte: String, texte: String) -> String {
        guard let k = cle64(cle), let b = try? AES.GCM.seal(Data(texte.utf8), using: k, authenticating: Data(contexte.utf8)) else { return "" }; return b.combined?.base64EncodedString() ?? ""
    }
    public func dechiffrer(cle: String, contexte: String, corps: String) -> String {
        guard let k = cle64(cle), let o = Data(base64Encoded: corps), let b = try? AES.GCM.SealedBox(combined: o), let c = try? AES.GCM.open(b, using: k, authenticating: Data(contexte.utf8)) else { return "" }; return String(data: c, encoding: .utf8) ?? ""
    }

    // ---- Réseau ----
    public func poster(url: String, corps: String, jeton: String, tour: Int32) {
        guard let u = URL(string: url) else { return }
        var q = URLRequest(url: u); q.httpMethod = "POST"; q.httpBody = Data(corps.utf8); q.setValue("application/json", forHTTPHeaderField: "Content-Type"); if !jeton.isEmpty { q.setValue("Bearer " + jeton, forHTTPHeaderField: "Authorization") }
        reseau.dataTask(with: q) { [weak self] d, r, _ in let s = (r as? HTTPURLResponse)?.statusCode ?? 0, t = d.flatMap { String(data: $0, encoding: .utf8) } ?? ""; DispatchQueue.main.async { self?.moteur.recue(tour: tour, statut: Int32(s), texte: t) } }.resume()
    }
    func annuler(_ fini: @escaping () -> Void) { reseau.getAllTasks { l in l.forEach { $0.cancel() }; DispatchQueue.main.async(execute: fini) } }
    public func alerter(titre: String, texte: String) {
        let c = UNMutableNotificationContent(); c.title = titre; c.body = texte; c.sound = .default; c.interruptionLevel = .timeSensitive
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "1", content: c, trigger: nil)) // « 1 » : la même que celle de la page, jamais deux à la fois
    }
    public func partageChange() { surPartage?(moteur.etatPartage()) }
}
