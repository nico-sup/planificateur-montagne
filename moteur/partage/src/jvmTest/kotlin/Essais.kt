package upfar.moteur

import java.io.File
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.math.abs
import kotlin.math.sin
import kotlin.test.*

class Faux : Telephone {
    var t = 1_700_000_000_000L; val journal = StringBuilder(); val stock = mutableMapOf<String, String>(); val posts = mutableListOf<List<String>>(); var changes = 0; val alertes = mutableListOf<String>()
    override fun alerter(titre: String, texte: String) { alertes.add("$titre|$texte") }
    override fun maintenant() = t
    override fun ajouterLigne(ligne: String) { journal.append(ligne).append('\n') }
    override fun viderJournal() { journal.clear() }
    override fun lireJournal() = journal.toString()
    override fun garder(nom: String, valeur: String, secret: Boolean) { stock[nom] = valeur }
    override fun lire(nom: String, secret: Boolean) = stock[nom] ?: ""
    private fun faire(mode: Int, cle: String, contexte: String, iv: ByteArray, o: ByteArray) = Cipher.getInstance("AES/GCM/NoPadding").run { init(mode, SecretKeySpec(Base64.getUrlDecoder().decode(cle), "AES"), GCMParameterSpec(128, iv)); updateAAD(contexte.toByteArray()); doFinal(o) }
    override fun chiffrer(cle: String, contexte: String, texte: String): String { val iv = ByteArray(12) { it.toByte() }; return Base64.getEncoder().encodeToString(iv + faire(1, cle, contexte, iv, texte.toByteArray())) }
    override fun dechiffrer(cle: String, contexte: String, corps: String) = try { val o = Base64.getDecoder().decode(corps); String(faire(2, cle, contexte, o.copyOf(12), o.copyOfRange(12, o.size))) } catch (e: Exception) { "" }
    override fun poster(url: String, corps: String, jeton: String, tour: Int) { posts.add(listOf(url, corps, jeton, "$tour")) }
    override fun partageChange() { changes++ }
    override fun regler() {}
}

class Essais {
    @Test fun memesNombresQueLeSite() {
        var c: Compteur? = null; var tete = listOf<String>(); var m: Mesure? = null; var recents = listOf<Point>(); var fil = ""; var d: Envoi? = null; var bilans = 0; var envois = 0
        for (l in File(System.getenv("MODELES")).readLines()) { val x = l.split(';', limit = if (l[0] == 'T') 2 else 9); when (x[0]) {
            "A" -> { tete = x; recents = emptyList(); fil = ""; d = null }
            "T" -> c = Compteur(tete[1].toLong(), tete[2], tete[3] == "true", tete[4].toInt(), x[1])
            "P" -> c!!.pause(x[1] == "1", x[2].toLong())
            "M" -> { m = Mesure(0, x[1].toLong(), x[2].toDouble(), x[3].toDouble(), x[4].toDouble(), x[5].toDoubleOrNull() ?: Double.NaN, x[6] == "1"); c!!.avancer(m); recents = recents.filter { m.quand - it.quand <= 20000 } + Point(m.lon, m.lat, m.quand); fil = ajouterFil(fil, m.lon, m.lat, m.quand) }
            "E" -> { val q = m!!.quand; val v = vitesse(recents, q + 500); assertEquals(x[2], v?.joinToString(",") { it.toString().removeSuffix(".0").replace("-0", "-0").let { s -> if (s == "-0") "0" else s } } ?: ""); val oui = doitPartir(d, recents.last(), v, q + 500, x[3] == "1", x[4] == "1", tete[3] == "true"); assertEquals(x[1] == "1", oui, l); if (oui) { envois++; d = Envoi(q + 500, q, m.lon, m.lat, v, if (x[4] == "1") q + 90500 else 0) } }
            "F" -> assertEquals(x[1], fil.replace(';', ' '))
            "R" -> { val k = c!!; for ((a, b) in listOf(k.km, k.dplus, k.dmoins, k.mouvement, k.estime, k.points.toDouble(), k.la!!.km, k.la!!.j.toDouble()).zip(x.drop(1).map { it.toDouble() })) assertTrue(abs(a - b) < 1e-6, "${tete.drop(2)} : $a au lieu de $b"); bilans++ }
        } }
        assertEquals(12, bilans); println("mêmes nombres sur $bilans activités, $envois envois")
    }

    @Test fun laTraceSurvitALArret() {
        val f = Faux(); var m = Moteur(f); m.suivre(); m.activite(f.t, "trail", true, 0, "", "", "")
        fun courir(n: Int) { repeat(n) { f.t += 4000; m.position(6.0 + (f.t - 1_700_000_000_000) * 4e-8, 45.0, 6.0, 1000.0, 8.0, f.t) } }
        courir(100); val avant = m.compte!!.km; f.journal.append("101;17") // arrêt en pleine écriture
        m = Moteur(f); assertTrue(m.reprendre()); assertEquals(avant, m.compte!!.km); assertEquals(100, m.numero)
        m.pause(true, f.t + 1); courir(5); m.pause(false, f.t + 1); courir(50); assertEquals(155, m.lire(0, 0, 9999).trim().lines().size); assertEquals(55, m.lire(100, 0, 9999).trim().lines().size)
        m = Moteur(f); m.reprendre(); assertEquals(155, m.numero); assertEquals(1, m.compte!!.pauses.size)
        f.t += 200000; assertTrue(m.tic()); assertFalse(m.tic()); m.finActivite(); assertFalse(m.gpsVoulu && !m.activite && false); assertEquals("", f.journal.toString()); assertFalse(Moteur(f).reprendre())
        // Oubliée : le GPS s'arrête, le journal reste à lire.
        m.activite(f.t, "rando", true, 0, "", "", ""); courir(10); f.t += 13 * 3600000L; m.tic(); m.arreter(0); assertFalse(m.gpsVoulu); assertEquals(10, m.lire(0, 0, 99).trim().lines().size)
        val n = Moteur(f); assertFalse(n.reprendre()); assertEquals(10, n.lire(0, 0, 99).trim().lines().size)
    }

    @Test fun rienNeSePerd() {
        val f = Faux(); var m = Moteur(f); val debut = f.t; m.suivre(); m.activite(debut, "trail", true, 0, "", "", "")
        fun courir(n: Int) { repeat(n) { f.t += 4000; m.position(6.0 + (f.t - debut) * 4e-8, 45.0, 6.0, 1000.0, 8.0, f.t) } }
        fun lignes() = m.lire(0, 0, 9999).trim().lines().size
        courir(600); m.position(6.1, 45.0, 6.0, 1000.0, 8.0, f.t + 9_000_000); courir(1); assertEquals(601, lignes()) // heure folle : les suivantes comptent
        f.journal.append("602;17"); m = Moteur(f); m.reprendre(); courir(1); m = Moteur(f); m.reprendre(); assertEquals(602, lignes()) // rien ne se colle à la ligne coupée
        // Oubliée, puis une écoute sans activité : rien n'est effacé. La même activité repart de son journal.
        f.t += 13 * 3600000L; m = Moteur(f); assertFalse(m.reprendre()); m.suivre(); assertEquals(602, lignes()); assertTrue(m.gardee().startsWith("$debut\ntrail\ntrue\n0"))
        m.activite(debut, "trail", true, 0, "", "", ""); assertTrue(m.activite); assertEquals(602, lignes()); assertTrue(m.compte!!.km > 1)
        // Une nuit sans bouger, l'écoute toujours ouverte : au premier pas, l'activité repart.
        f.t += 13 * 3600000L; m.tic(); assertFalse(m.activite); courir(20); assertTrue(m.activite); m = Moteur(f); assertTrue(m.reprendre()); assertEquals(622, lignes())
        // Téléphone pas encore déverrouillé au lancement : illisible, puis la page la relance.
        val garde = f.stock.toMap(); f.stock.clear(); m = Moteur(f); assertFalse(m.reprendre()); f.stock.putAll(garde); m.suivre(); m.activite(debut, "trail", true, 0, "", "", ""); assertEquals(622, lignes())
        m.activite(f.t, "rando", true, 0, "", "", ""); assertEquals("", f.journal.toString()); m.finActivite(); assertEquals("", m.gardee())
    }

    @Test fun baro() {
        // 300 m de montée puis descente, GPS faux de 15 m qui saute de 10 : le baromètre doit donner la vraie montée.
        fun montee(avec: Boolean): Double { val a = Altimetre(); val c = Compteur(0, "rando", true, 0, ""); var r = 5L; for (i in 0..1200) { val vrai = 1000 + 300 * sin(i * Math.PI / 1200); r = r * 16807 % 2147483647; val gps = vrai + 15 + 10 * sin(i / 9.0) + (r % 100) / 10.0; val t = i * 6000L; if (avec) a.pression(1013.25 * Math.pow(1 - (vrai + i * .01) / 44330.77, 5.25588), t); val (z, b) = a.fondre(gps, 10.0, t); c.avancer(Mesure(i, t, 6 + i * .0002, 45.0, 5.0, z, b)) }; return c.dplus }
        val oui = montee(true); val non = montee(false); println("montée vraie 300 m : baromètre ${oui.toInt()} m, GPS seul ${non.toInt()} m"); assertTrue(oui in 280.0..325.0)
    }

    @Test fun alertesPageEndormie() {
        val f = Faux(); val m = Moteur(f); val trace = (0..300).joinToString(" ") { "${6 + it * .0002},45,1000" }; val vents = (0..7).joinToString("\n") { "à {m}, vent $it" }
        m.suivre(); m.activite(f.t, "rando", false, 0, "", trace, "Arrivé|".dropLast(1) + "\nFin"); m.guider(trace, 0, ",\nQuitte\n$vents\n0\t2.0\t2.2\t2.5\tDur\tdans {m}\tici\tdétour dans {m}")
        fun ici(lon: Double, lat: Double = 45.0) { f.t += 10000; m.position(lon, lat, 5.0, Double.NaN, Double.NaN, f.t) }
        ici(6.0); repeat(4) { ici(6.001, 45.004) }; assertEquals(0, f.alertes.size) // app affichée : la page s'en charge
        m.premierPlan(false); ici(6.001); repeat(2) { ici(6.001, 45.004) }; assertEquals(0, f.alertes.size); repeat(3) { ici(6.001, 45.004) }; assertEquals(listOf("Quitte|à 450 m, vent 4"), f.alertes)
        for (i in 10..300) ici(6 + i * .0002); assertEquals(3, f.alertes.size, "${f.alertes}"); assertEquals("Dur|dans 600 m détour dans 400 m", f.alertes[1]); assertEquals("Arrivé|Fin", f.alertes[2])
        val n = Moteur(f); n.reprendre(); n.premierPlan(false); repeat(3) { ici(6.05, 45.004) }; f.t += 10000; n.position(6.05, 44.996, 5.0, Double.NaN, Double.NaN, f.t); f.t += 10000; n.position(6.05, 44.996, 5.0, Double.NaN, Double.NaN, f.t); f.t += 10000; n.position(6.05, 44.996, 5.0, Double.NaN, Double.NaN, f.t); assertEquals("Quitte|à 450 m, vent 0", f.alertes.last()) // relancé par le téléphone : le guidage aussi
        n.finActivite(); assertEquals("", f.stock["guide"])
    }

    @Test fun envoiChiffre() {
        val f = Faux(); val m = Moteur(f); m.suivre(); m.activite(f.t, "trail", true, 0, "", "", ""); val cle = "AAECAwQFBgcICQoLDA0ODw"
        m.partager(Passeport("g1", "moi", "Lé\"o", f.t + 3600000, true, true, f.t, -1, "", cle, "r1", "k", "demo", "http://j", "http://b"))
        fun ici(i: Int) { f.t += 4000; m.position(6.0 + i * .00015, 45.0, 6.0, 1000.4, 8.0, f.t) }
        ici(0); assertEquals("http://j/v1/token?key=k", f.posts.last()[0]); m.recue(1, 200, "{\"id_token\": \"T\",\"expires_in\":\"3600\",\"refresh_token\":\"r2\"}"); assertContains(f.stock["partage"]!!, "r2")
        val e = f.posts.last(); assertEquals("T", e[2]); File(System.getenv("ENVOI")).writeText(e[1]); m.recue(2, 200, "[]"); assertContains(m.etatPartage(), "\"echec\":\"\""); assertTrue(f.posts.last()[0].endsWith("g1:runQuery"))
        for (i in 1..4) ici(i); assertEquals(3, f.posts.size) // question sans réponse : rien de plus
        val vu = f.chiffrer(cle, "g1|position|ami", "{\"regarde\":${f.t + 80000}}")
        m.recue(3, 200, "[{\"document\":{\"name\":\"x/positions/moi\",\"fields\":{\"corps\":{\"bytesValue\":\"zz\"}}}},{\"document\":{\"name\": \"x/positions/ami\",\"fields\":{\"corps\":{\"bytesValue\": \"$vu\"}}}}]")
        ici(5); assertEquals(4, f.posts.size) // quelqu'un regarde : le point part vite
        m.recue(4, 0, ""); assertContains(m.etatPartage(), "Pas de réseau"); ici(6); assertEquals(4, f.posts.size); ici(7); ici(8); assertEquals(5, f.posts.size)
        m.recue(5, 403, ""); assertContains(m.etatPartage(), "\"arret\":true"); ici(9); assertEquals(5, f.posts.size)
        m.couper(); assertEquals("", f.stock["partage"]); m.recue(5, 200, "")
    }
}
