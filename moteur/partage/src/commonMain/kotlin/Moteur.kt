package upfar.moteur

// Ce que chaque téléphone fait à sa façon. Tout est appelé sur le fil principal.
interface Telephone {
    fun maintenant(): Long
    fun ajouterLigne(ligne: String) // écrite tout de suite dans le journal, même écran verrouillé
    fun viderJournal()
    fun lireJournal(): String
    fun garder(nom: String, valeur: String, secret: Boolean) // valeur vide : effacer
    fun lire(nom: String, secret: Boolean): String
    fun chiffrer(cle: String, contexte: String, texte: String): String // AES-GCM, rendu en base64 ; vide si impossible
    fun dechiffrer(cle: String, contexte: String, corps: String): String
    fun poster(url: String, corps: String, jeton: String, tour: Int) // la réponse revient par `recue`
    fun partageChange()
    fun alerter(titre: String, texte: String) // sur l'écran verrouillé, avec le son
    fun regler() // le besoin de position a changé : lire `gpsVoulu` et `activite`
}

// Le moteur de position. Il mesure, écrit, compte et envoie sans la page web : l'iPhone peut l'endormir, la trace continue.
class Moteur(private val tel: Telephone) {
    private val journal = mutableListOf<Mesure>(); private var n = 0; private var jeton = 0; private var ecoute = false
    private val alti = Altimetre(); private var compteur: Compteur? = null; private var partage: Partage? = null; private var devant = true; private var yeux = false; private var recuA = 0L; private var guide: Guide? = null; private var arrive = false
    private var entete = ""
    private var oubliee: Compteur? = null // douze heures sans bouger : le GPS s'arrête, mais rien n'est effacé tant que l'écran ne l'a pas rangée

    val gpsVoulu get() = ecoute || compteur != null
    val activite get() = compteur != null
    val enPause get() = compteur?.enPause ?: false
    val compte get() = compteur
    val numero get() = n

    // ---- Au lancement : le téléphone avait fermé l'app, l'activité reprend où elle en était ----
    fun reprendre(): Boolean {
        if (compteur != null) return true; if (oubliee != null) return false
        val s = tel.lire("activite", false).split('\n'); if (s.size != 6) return false
        val debut = s[0].toLongOrNull() ?: return false; val c = Compteur(debut, s[1], s[2] == "true", s[3].toIntOrNull() ?: 0, s[5]); poserPauses(c, s[4]); entete = s.take(4).joinToString("\n"); trace = s[5]
        val t = tel.lireJournal(); if (t.isNotEmpty() && !t.endsWith("\n")) tel.ajouterLigne("") // ligne coupée par l'arrêt : la suivante ne s'y colle pas
        journal.clear(); var k = 0; for (l in t.split('\n')) Mesure.lire(l)?.let { if (it.n > k) { journal.add(it); k = it.n; c.avancer(it) } }; n = maxOf(n, k)
        if (tel.maintenant() - derniereFois(c) > OUBLI) { oubliee = c; return false } // oubliée : le journal reste lisible, l'écran la rangera
        compteur = c; recuA = tel.maintenant(); Passeport.lire(tel.lire("partage", true))?.let { if (it.fin > tel.maintenant()) partage = Partage(it, tel) }
        arrive = c.auBout; tel.lire("guide", false).split('\u0001').let { if (it.size == 3) guide = Guide(it[0], it[1].toIntOrNull() ?: -1, it[2]) }
        tel.regler(); return true
    }

    // ---- L'écran écoute ----
    fun suivre(): Int { ecoute = true; if (recuA == 0L) recuA = tel.maintenant(); if (compteur == null && oubliee == null && journal.size > 500) { journal.clear(); tel.viderJournal() }; tel.regler(); return ++jeton }
    // Une écoute remplacée ne coupe pas la nouvelle. 0 : plus personne, quoi qu'il arrive.
    fun arreter(j: Int) { if (j != 0 && j != jeton) return; ecoute = false; if (compteur == null) recuA = 0; tel.regler() }
    // Les mesures d'après le numéro `apres`, ou d'après l'heure `depuis`. Par paquets : l'appelant redemande tant qu'il en reçoit.
    fun lire(apres: Int, depuis: Long, max: Int): String {
        val l = StringBuilder(); var k = 0; for (m in journal) { if (m.n <= apres || m.quand <= depuis) continue; if (k++ == max) break; l.append(m.ligne()).append('\n') }; return l.toString()
    }

    // ---- L'activité ----
    private var trace = ""
    private fun poserPauses(c: Compteur, t: String) { for (p in t.split(' ')) { val (x, y) = p.split(',').map { it.toLongOrNull() ?: 0 }.takeIf { it.size == 2 } ?: continue; c.pauses.add(longArrayOf(x, y)) } }
    private fun garderActivite() { val c = compteur ?: return; tel.garder("activite", "$entete\n${c.pauses.joinToString(" ") { "${it[0]},${it[1]}" }}\n$trace", false) }
    // `pauses` : « début,fin début,fin », fin à 0 si elle dure encore. Rappelée avec le même départ, elle ne remet rien à zéro.
    fun activite(debut: Long, type: String, libre: Boolean, j: Int, pauses: String, trace: String, arrivee: String) {
        tel.garder("arrivee", arrivee, false)
        // La même, que le moteur n'avait pas reprise (téléphone redémarré, oubliée) : elle repart de son journal, jamais de zéro.
        if (compteur == null) reprendre(); oubliee?.let { if (it.debut == debut) reveiller(it) }
        val c = compteur; this.trace = trace
        if (c != null && c.debut == debut) c.changerTrace(trace)
        else { journal.clear(); tel.viderJournal(); compteur = Compteur(debut, type, libre, j, trace).also { poserPauses(it, pauses) }; oubliee = null; arrive = false; entete = listOf(debut, type, libre, j).joinToString("\n"); recuA = tel.maintenant() }
        garderActivite(); tel.regler()
    }
    private fun reveiller(c: Compteur) { compteur = c; oubliee = null; recuA = tel.maintenant() }
    private fun derniereFois(c: Compteur) = maxOf(c.dernier, c.pauses.maxOfOrNull { maxOf(it[0], it[1]) } ?: 0)
    // L'activité que le moteur garde, pour un écran qui a perdu la sienne : départ, type, libre, jour, pauses. Vide : aucune.
    fun gardee(): String { val c = compteur ?: oubliee ?: return ""; return "$entete\n${c.pauses.joinToString(" ") { "${it[0]},${it[1]}" }}" }
    fun pause(oui: Boolean, quand: Long) { compteur?.pause(oui, quand); garderActivite(); tel.regler() }
    // Le guidage ouvert : les alertes partent d'ici quand la page est cachée. Trace vide : il est fermé.
    fun guider(trace: String, jour: Int, textes: String) { guide = if (trace.isEmpty()) null else Guide(trace, jour, textes); tel.garder("guide", if (trace.isEmpty()) "" else "$trace\u0001$jour\u0001$textes", false) }
    fun finActivite() { compteur = null; oubliee = null; guider("", -1, ""); tel.garder("activite", "", false); couper(); journal.clear(); tel.viderJournal(); if (!ecoute) recuA = 0; tel.regler() }

    // ---- Le partage avec le groupe ----
    fun partager(p: Passeport) { val x = partage; if (x != null && x.id == p.id) x.reprendre(p) else partage = Partage(p, tel); regards(); tel.garder("partage", p.texte(), true); partage?.tenter() }
    fun couper() { partage = null; tel.garder("partage", "", true) }
    fun etatPartage() = partage?.etat() ?: "null"
    private fun regards() { partage?.yeux = yeux && devant }
    fun regarder(oui: Boolean) { yeux = oui; regards(); if (oui) partage?.tenter() }
    fun premierPlan(oui: Boolean) { devant = oui; regards() }
    fun vus(jusqua: Long) { partage?.vus(jusqua) }
    fun recue(tour: Int, statut: Int, texte: String) { partage?.recue(tour, statut, texte) }

    // ---- Les capteurs ----
    fun hauteur(m: Double, neuf: Boolean) = alti.hauteur(m, tel.maintenant(), neuf)
    fun pression(hpa: Double) = alti.pression(hpa, tel.maintenant())
    fun immobile(oui: Boolean) { partage?.immobile = oui }
    // Une position du téléphone. `alt` et `precisionV` : NaN si inconnues. Rend la mesure gardée, ou null.
    fun position(lon: Double, lat: Double, precision: Double, alt: Double, precisionV: Double, quand: Long): Mesure? {
        if (!gpsVoulu || precision < 0 || !lon.isFinite() || !lat.isFinite()) return null
        recuA = tel.maintenant(); @Suppress("NAME_SHADOWING") val quand = if (quand > recuA + 60000) recuA else quand // une heure dans le futur bloquerait toutes les suivantes
        if (journal.isNotEmpty() && quand <= journal.last().quand) return null
        val (z, baro) = alti.fondre(if (precisionV < 0) Double.NaN else alt, if (precisionV.isNaN()) 10.0 else precisionV, quand)
        val m = Mesure(++n, quand, lon, lat, precision, z, baro); journal.add(m); oubliee?.let { if (it.avancer(m)) { reveiller(it); tel.ajouterLigne(m.ligne()); tel.regler(); return m } } // après une longue nuit, la marche repart
        if (compteur != null || oubliee != null) tel.ajouterLigne(m.ligne()) else if (journal.size > 2000) journal.removeAt(0)
        compteur?.avancer(m); partage?.mesure(m, compteur)
        guide?.mesure(m)?.let { (titre, texte) -> if (!devant) tel.alerter(titre, texte) } // app affichée, la page le dit déjà
        val c = compteur; if (c != null && !arrive && c.auBout) { arrive = true; val l = tel.lire("arrivee", false).split('\n'); if (!devant && l.size == 2) tel.alerter(l[0], l[1]) }
        return m
    }
    // Toutes les 30 secondes environ. Rend vrai s'il faut relancer le GPS : muet depuis trois minutes, l'iPhone a pu le couper sans le dire.
    fun tic(): Boolean {
        val c = compteur; val t = tel.maintenant(); if (c != null && t - derniereFois(c) > OUBLI) { compteur = null; oubliee = c; couper(); tel.regler(); return false } // oubliée depuis douze heures : la batterie d'abord. Le journal reste, l'écran la rangera.
        partage?.tenter(); if (!gpsVoulu || recuA == 0L || t - recuA < SILENCE) return false; recuA = t; return true
    }
    private companion object { const val OUBLI = 12 * 3600000L; const val SILENCE = 180000L }
}
