package upfar.moteur.android

import android.Manifest
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import upfar.moteur.Passeport

// Le pont vers la page : elle demande, écoute et rattrape. Rien de vital ne passe par elle.
@CapacitorPlugin(name = "Moteur", permissions = [Permission(strings = [Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION], alias = "position")])
class MoteurPlugin : Plugin() {
    private lateinit var tel: MoteurTelephone; private var fond = true; private var devant = true
    private val m get() = tel.moteur

    override fun load() {
        tel = MoteurTelephone.de(context)
        tel.main.post {
            tel.surMesure = { if (devant || fond) dire("mesure", "ligne", it) } // écran éteint et personne n'attend : la page dort, la batterie dure
            tel.surRefus = { notifyListeners("refus", JSObject().put("code", it)) }
            tel.surPartage = { dire("partage", "etat", it) }
            m.reprendre()
        }
    }
    private fun dire(quoi: String, nom: String, x: String) = notifyListeners(quoi, JSObject().put(nom, x))
    private fun faire(call: PluginCall, f: (JSObject) -> Unit) { tel.main.post { val r = JSObject(); f(r); call.resolve(r) } }
    override fun handleOnStart() { devant = true; tel.main.post { m.premierPlan(true) } }
    override fun handleOnStop() { devant = false; tel.main.post { m.premierPlan(false) } }
    override fun handleOnDestroy() { tel.main.post { tel.surMesure = null; tel.surRefus = null; tel.surPartage = null; m.arreter(0) } }

    @PluginMethod fun suivre(call: PluginCall) {
        for (k in listOf("titre", "texte", "canal")) call.getString(k)?.let { tel.garder(k, it, false) }
        if (tel.permis()) lancer(call) else requestPermissionForAlias("position", call, "repondu")
    }
    @PermissionCallback private fun repondu(call: PluginCall) = lancer(call)
    private fun lancer(call: PluginCall) = faire(call) { val j = m.suivre(); it.put("jeton", j).put("n", m.numero) }
    @PluginMethod fun arreter(call: PluginCall) = faire(call) { m.arreter(call.getInt("jeton", 0)!!) }
    @PluginMethod fun fond(call: PluginCall) = faire(call) { fond = call.getBoolean("oui", true)!! }
    @PluginMethod fun relancer(call: PluginCall) = faire(call) { tel.relancer() }
    @PluginMethod fun lire(call: PluginCall) = faire(call) { it.put("lignes", m.lire(call.getInt("apres", 0)!!, long(call, "depuis"), 1000)) }
    @PluginMethod fun activite(call: PluginCall) = faire(call) { m.activite(long(call, "debut"), call.getString("type", "rando")!!, call.getBoolean("libre", true)!!, call.getInt("j", 0)!!, call.getString("pauses", "")!!, call.getString("trace", "")!!, call.getString("arrivee", "")!!) }
    @PluginMethod fun guider(call: PluginCall) = faire(call) { m.guider(call.getString("trace", "")!!, call.getInt("jour", -1)!!, call.getString("textes", "")!!) }
    @PluginMethod fun pause(call: PluginCall) = faire(call) { m.pause(call.getBoolean("oui", false)!!, long(call, "quand")) }
    @PluginMethod fun finActivite(call: PluginCall) = faire(call) { m.finActivite() }
    @PluginMethod fun partager(call: PluginCall) = faire(call) {
        val s = { k: String -> call.getString(k, "")!! }
        m.partager(Passeport(s("id"), s("uid"), s("prenom"), long(call, "fin"), call.getBoolean("proches", false)!!, call.getBoolean("course", false)!!, long(call, "lance"), call.getInt("jourLance", -1)!!, s("fil"), s("cle"), s("jeton"), s("api"), s("projet"), s("origineJeton"), s("origineBase")))
    }
    // Rend la main quand plus aucun envoi n'est en route : la page peut alors effacer le point pour de bon.
    @PluginMethod fun couper(call: PluginCall) { tel.main.post { m.couper(); tel.apresEnvoi { call.resolve() } } }
    @PluginMethod fun regarder(call: PluginCall) = faire(call) { m.regarder(call.getBoolean("oui", false)!!) }
    @PluginMethod fun vus(call: PluginCall) = faire(call) { m.vus(long(call, "jusqua")) }
    @PluginMethod fun etat(call: PluginCall) = faire(call) { it.put("n", m.numero).put("km", m.compte?.km ?: 0.0).put("dplus", m.compte?.dplus ?: 0.0).put("activite", m.activite).put("gardee", m.gardee()).put("partage", m.etatPartage()) }
    // Pour les essais : la page vérifie qu'elle sait ouvrir ce que le téléphone chiffre.
    @PluginMethod fun essai(call: PluginCall) = faire(call) { it.put("corps", tel.chiffrer(call.getString("cle", "")!!, call.getString("contexte", "")!!, call.getString("texte", "")!!)) }
    private fun long(call: PluginCall, k: String): Long = (call.data.opt(k) as? Number)?.toLong() ?: 0L // les heures dépassent la taille d'un entier simple
}
