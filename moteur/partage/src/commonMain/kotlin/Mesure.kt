package upfar.moteur

import kotlin.math.*

// Une mesure du téléphone, numérotée. Le numéro permet à l'écran de voir ce qui lui manque ; l'heure est celle du satellite, pas celle de la lecture.
class Mesure(val n: Int, val quand: Long, val lon: Double, val lat: Double, val precision: Double, val alt: Double, val baro: Boolean) {
    // Une ligne du journal : « n;quand;lon;lat;precision;alt;baro ». Le même texte va dans le fichier et à l'écran.
    fun ligne() = "$n;$quand;$lon;$lat;$precision;${if (alt.isNaN()) "" else alt.toString()};${if (baro) 1 else 0}"

    companion object {
        fun lire(ligne: String): Mesure? {
            val l = ligne.split(';'); if (l.size != 7) return null // ligne coupée par un arrêt du téléphone
            return Mesure(l[0].toIntOrNull() ?: return null, l[1].toLongOrNull() ?: return null, l[2].toDoubleOrNull() ?: return null, l[3].toDoubleOrNull() ?: return null, l[4].toDoubleOrNull() ?: return null, l[5].toDoubleOrNull() ?: Double.NaN, l[6] == "1")
        }
    }
}

// L'altitude : le baromètre sent un mètre de montée, mais ne sait pas à quelle hauteur il est ; le GPS le sait, à dix ou vingt mètres près, et saute sans cesse.
// On suit donc le baromètre, ramené très lentement vers le GPS : la météo qui change ne compte pas comme une montée.
class Altimetre {
    private var rel = Double.NaN; private var relQuand = 0L; private var ecart = Double.NaN; private var vu = 0L; private var lisse = Double.NaN

    // Hauteur relative, en mètres (iPhone). `neuf` : le capteur repart de zéro.
    fun hauteur(m: Double, quand: Long, neuf: Boolean = false) { if (neuf) { if (!ecart.isNaN() && !rel.isNaN()) ecart += rel - m }; rel = m; relQuand = quand }
    // Pression en hectopascals (Android), adoucie : le capteur tremble de quelques décimètres.
    fun pression(hpa: Double, quand: Long) { if (hpa < 300 || hpa > 1100) return; lisse = if (lisse.isNaN() || quand - relQuand > 60000) hpa else lisse + (hpa - lisse) * .2; hauteur(44330.77 * (1 - (lisse / 1013.25).pow(.190263)), quand) }

    val frais get() = !rel.isNaN()
    // L'altitude à retenir pour une mesure GPS. Rend NaN si l'on ne sait pas.
    fun fondre(gps: Double, precisionV: Double, quand: Long): Pair<Double, Boolean> {
        if (rel.isNaN() || quand - relQuand > 120000) return gps to false // pas de baromètre, ou muet : le GPS seul
        val bon = !gps.isNaN() && precisionV <= 25
        if (ecart.isNaN()) { if (!bon) return gps to false; ecart = gps - rel; vu = quand } else if (bon) {
            val s = max(0L, quand - vu) / 1000.0; val borne = s / 120 // un demi-mètre par minute au plus
            ecart += ((gps - rel - ecart) * min(1.0, s / 600)).coerceIn(-borne, borne); vu = quand
        }
        return round((rel + ecart) * 10) / 10 to true
    }
}
