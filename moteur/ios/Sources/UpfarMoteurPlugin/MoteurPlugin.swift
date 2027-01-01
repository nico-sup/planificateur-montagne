import Capacitor
import Foundation
import MoteurPartage
import UIKit

// Le pont vers la page : elle demande, écoute et rattrape. Rien de vital ne passe par elle.
@objc(MoteurPlugin)
public class MoteurPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MoteurPlugin"
    public let jsName = "Moteur"
    public let pluginMethods: [CAPPluginMethod] = ["suivre", "arreter", "fond", "lire", "relancer", "activite", "pause", "finActivite", "guider", "partager", "couper", "regarder", "vus", "etat", "essai", "coffre"].map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private let tel = MoteurTelephone.seul
    private var fond = true, devant = true
    private var m: Moteur { tel.moteur }

    public override func load() {
        tel.surMesure = { [weak self] l in guard let s = self, s.devant || s.fond else { return }; s.notifyListeners("mesure", data: ["ligne": l]) } // écran éteint et personne n'attend : la page dort, la batterie dure
        tel.surRefus = { [weak self] c in self?.notifyListeners("refus", data: ["code": c]) }
        tel.surPartage = { [weak self] e in self?.notifyListeners("partage", data: ["etat": e]) }
        let c = NotificationCenter.default
        c.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.devant = false; self?.m.premierPlan(oui: false) }
        c.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in self?.devant = true; self?.m.premierPlan(oui: true) }
        devant = UIApplication.shared.applicationState != .background; m.premierPlan(oui: devant); tel.reprendre()
    }
    private func faire(_ call: CAPPluginCall, _ f: @escaping () -> [String: Any]) { DispatchQueue.main.async { call.resolve(f()) } }

    @objc func suivre(_ call: CAPPluginCall) { faire(call) { let j = self.m.suivre(); return ["jeton": Int(j), "n": Int(self.m.numero)] } }
    @objc func arreter(_ call: CAPPluginCall) { faire(call) { self.m.arreter(j: Int32(call.getInt("jeton") ?? 0)); return [:] } }
    @objc func fond(_ call: CAPPluginCall) { faire(call) { self.fond = call.getBool("oui") ?? true; return [:] } }
    @objc func relancer(_ call: CAPPluginCall) { faire(call) { self.tel.relancer(); return [:] } }
    @objc func lire(_ call: CAPPluginCall) { faire(call) { ["lignes": self.m.lire(apres: Int32(call.getInt("apres") ?? 0), depuis: Int64(call.getDouble("depuis") ?? 0), max: 1000)] } }
    @objc func activite(_ call: CAPPluginCall) { faire(call) { self.m.activite(debut: Int64(call.getDouble("debut") ?? 0), type: call.getString("type") ?? "rando", libre: call.getBool("libre") ?? true, j: Int32(call.getInt("j") ?? 0), pauses: call.getString("pauses") ?? "", trace: call.getString("trace") ?? "", arrivee: call.getString("arrivee") ?? ""); return [:] } }
    @objc func guider(_ call: CAPPluginCall) { faire(call) { self.m.guider(trace: call.getString("trace") ?? "", jour: Int32(call.getInt("jour") ?? -1), textes: call.getString("textes") ?? ""); return [:] } }
    @objc func pause(_ call: CAPPluginCall) { faire(call) { self.m.pause(oui: call.getBool("oui") ?? false, quand: Int64(call.getDouble("quand") ?? 0)); return [:] } }
    @objc func finActivite(_ call: CAPPluginCall) { faire(call) { self.m.finActivite(); return [:] } }
    @objc func partager(_ call: CAPPluginCall) {
        faire(call) {
            let s = { (k: String) in call.getString(k) ?? "" }
            self.m.partager(p: Passeport(id: s("id"), uid: s("uid"), prenom: s("prenom"), fin: Int64(call.getDouble("fin") ?? 0), proches: call.getBool("proches") ?? false, course: call.getBool("course") ?? false, lance: Int64(call.getDouble("lance") ?? 0), jourLance: Int32(call.getInt("jourLance") ?? -1), fil: s("fil"), cle: s("cle"), jeton: s("jeton"), api: s("api"), projet: s("projet"), origineJeton: s("origineJeton"), origineBase: s("origineBase")))
            return [:]
        }
    }
    // Rend la main quand plus aucun envoi n'est en route : la page peut alors effacer le point pour de bon.
    @objc func couper(_ call: CAPPluginCall) { DispatchQueue.main.async { self.m.couper(); self.tel.annuler { call.resolve() } } }
    @objc func regarder(_ call: CAPPluginCall) { faire(call) { self.m.regarder(oui: call.getBool("oui") ?? false); return [:] } }
    @objc func vus(_ call: CAPPluginCall) { faire(call) { self.m.vus(jusqua: Int64(call.getDouble("jusqua") ?? 0)); return [:] } }
    @objc func etat(_ call: CAPPluginCall) { faire(call) { let c = self.m.compte; return ["n": Int(self.m.numero), "km": c?.km ?? 0, "dplus": c?.dplus ?? 0, "activite": self.m.activite, "gardee": self.m.gardee(), "partage": self.m.etatPartage()] } }
    // Les clés des groupes, dans le trousseau de l'iPhone : il survit à l'app supprimée, et rien ne part vers un serveur. Sans `valeur`, lit seulement ; vide, efface.
    @objc func coffre(_ call: CAPPluginCall) {
        faire(call) {
            let nom = "page-" + (call.getString("nom") ?? "")
            if let v = call.getString("valeur") { self.tel.garder(nom: nom, valeur: v, secret: true) }
            return ["valeur": self.tel.lire(nom: nom, secret: true)]
        }
    }
    // Pour les essais : la page vérifie qu'elle sait ouvrir ce que le téléphone chiffre.
    @objc func essai(_ call: CAPPluginCall) { faire(call) { ["corps": self.tel.chiffrer(cle: call.getString("cle") ?? "", contexte: call.getString("contexte") ?? "", texte: call.getString("texte") ?? "")] } }
}
