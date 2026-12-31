package upfar.moteur

import kotlin.math.*

// Les alertes du guidage, page endormie : trace quittée, et portion délicate avant le carrefour où l'on peut encore choisir. Mêmes règles que src/terrain-vue.js.
// `textes`, déjà traduits, une ligne chacun : la virgule des nombres ; le titre « trace quittée » ; huit phrases, du nord au nord-ouest ; puis une ligne par portion, séparée par des tabulations : étape, km du choix, km du début, km de la fin, titre, phrase avant, phrase dedans, phrase du détour.
class Guide(trace: String, private val jour: Int, textes: String) {
    private class Portion(val j: Int, val choix: Double, val km0: Double, val km1: Double, val titre: String, val avant: String, val dedans: String, val detour: String) { var dite = false }
    private val etapes = Etape.lire(trace); private val l = textes.split('\n'); private val virgule = l.getOrElse(0) { "," }
    private val portions = l.drop(10).mapNotNull { x -> val c = x.split('\t'); if (c.size != 8) null else Portion(c[0].toIntOrNull() ?: return@mapNotNull null, c[1].toDoubleOrNull() ?: return@mapNotNull null, c[2].toDoubleOrNull() ?: return@mapNotNull null, c[3].toDoubleOrNull() ?: return@mapNotNull null, c[4], c[5], c[6], c[7]) }
    private var j = -1; private var km = 0.0; private var ecart = Double.POSITIVE_INFINITY; private var hors = 0; private var alerte = false; private var premier = true

    private fun metres(m: Double) = if (m < 950) "${max(10L, (m / 10).roundToLong() * 10)} m" else "${fixe(m / 1000, 1).removeSuffix(".0").replace(".", virgule)} km"
    private fun direction(a: Mesure, b: Pied): Int {
        val y = sin((b.lon - a.lon) * RAD) * cos(b.lat * RAD); val x = cos(a.lat * RAD) * sin(b.lat * RAD) - sin(a.lat * RAD) * cos(b.lat * RAD) * cos((b.lon - a.lon) * RAD)
        return (((atan2(y, x) / RAD + 360) % 360) / 45).roundToInt() % 8
    }

    // Rend le titre et la phrase à afficher, ou null.
    fun mesure(m: Mesure): Pair<String, String>? {
        if (etapes.isEmpty()) return null
        val suivi = j >= 0 && ecart < 300; val p = etapes.mapIndexed { k, e -> e.projeter(m.lon, m.lat, if (suivi && k == j) km * 1000 else Double.NaN) }
        val min = p.minOf { it.ecart }; val pres = p.indices.filter { p[it].ecart <= min + 25 }; val vise = if (suivi) j else jour
        val k = pres.find { it == vise } ?: pres.find { suivi && it == j + 1 } ?: pres.find { it == jour } ?: pres[0]
        j = k; km = p[k].m / 1000; ecart = p[k].ecart; val debut = premier; premier = false
        val dehors = ecart > max(60.0, m.precision * 1.5 + 25)
        hors = if (dehors && ecart <= 5000) hors + 1 else 0; if (!dehors) alerte = false
        if (hors >= 3 && !alerte) { alerte = true; return l.getOrElse(1) { "" } to l.getOrElse(2 + direction(m, p[k])) { "" }.replace("{m}", metres(ecart)) }
        if (dehors) return null
        val x = portions.firstOrNull { it.j == j && it.km1 > km + .02 && it.choix - km < .4 && !it.dite } ?: return null
        x.dite = true; if (debut) return null
        val phrase = if (km >= x.km0 - .02) x.dedans else x.avant.replace("{m}", metres((x.km0 - km) * 1000)); val reste = x.choix - km
        return x.titre to phrase + if (x.detour.isNotEmpty() && reste > .03) " " + x.detour.replace("{m}", metres(reste * 1000)) else ""
    }
}
