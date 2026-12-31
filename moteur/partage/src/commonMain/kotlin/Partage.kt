package upfar.moteur

import kotlin.math.*

internal fun json(t: String) = buildString {
    append('"'); for (c in t) when { c == '"' || c == '\\' -> { append('\\'); append(c) }; c < ' ' -> append("\\u" + c.code.toString(16).padStart(4, '0')); else -> append(c) }; append('"')
}
private fun champ(texte: String, nom: String) = Regex("\"$nom\"\\s*:\\s*\"([^\"]+)\"").find(texte)?.groupValues?.get(1)

// Tout ce qu'il faut pour envoyer sans l'écran : gardé dans le coffre du téléphone, effacé dès que le partage s'arrête.
class Passeport(val id: String, val uid: String, val prenom: String, val fin: Long, val proches: Boolean, val course: Boolean, val lance: Long, val jourLance: Int, val fil: String, val cle: String, val jeton: String, val api: String, val projet: String, val origineJeton: String, val origineBase: String) {
    fun texte() = listOf(id, uid, prenom.replace('\n', ' '), fin, proches, course, lance, jourLance, fil, cle, jeton, api, projet, origineJeton, origineBase).joinToString("\n")
    companion object { fun lire(t: String): Passeport? { val l = t.split('\n'); return if (l.size != 15) null else Passeport(l[0], l[1], l[2], l[3].toLong(), l[4] == "true", l[5] == "true", l[6].toLong(), l[7].toInt(), l[8], l[9], l[10], l[11], l[12], l[13], l[14]) } }
}

// L'envoi chiffré de ma position au groupe : comme src/partage.js et src/serveur.js, sans page web.
internal class Partage(private var p: Passeport, private val tel: Telephone) {
    private enum class Etape { RIEN, JETON, ENVOI, REGARDS }
    private var etape = Etape.RIEN; private var enCours = 0L; private var tour = 0; private var attente = 0L
    private var refresh = p.jeton; private var acces = ""; private var accesFin = 0L
    private var fil = p.fil; private var recents = listOf<Point>(); private var fix: Mesure? = null; private var jour = -1; private var km = -1.0; private var hors = false
    private var dernier: Envoi? = null; private var essai: Envoi? = null; private var vuJusqua = 0L; private var echec = ""; private var arret = false
    var yeux = false; var immobile = false
    val id get() = p.id
    fun reprendre(n: Passeport) { p = n; refresh = n.jeton; arret = false; attente = 0 }
    fun vus(jusqua: Long) { vuJusqua = min(jusqua, tel.maintenant() + REGARD) }
    // Pour l'écran : ce qui est vraiment parti.
    fun etat() = "{\"id\":${json(p.id)},\"arret\":$arret,\"echec\":${json(echec)},\"dernier\":${dernier?.let { "{\"t\":${it.t},\"quand\":${it.quand},\"p\":[${it.lon},${it.lat}],\"v\":${vecteur(it.v)},\"regarde\":${it.regarde}}" } ?: "null"}}"
    private fun vecteur(v: DoubleArray?) = v?.let { "[${it[0]},${it[1]}]" } ?: "null"

    fun mesure(m: Mesure, c: Compteur?) {
        val f = fix; if (m.precision > 60 && f != null && m.quand - f.quand < 60000) return // une mesure floue ferait sauter le point
        recents = (if (recents.isNotEmpty() && m.quand < recents.last().quand) emptyList() else recents).filter { m.quand - it.quand <= 20000 } + Point(m.lon, m.lat, m.quand)
        fix = m; val la = c?.la; val libre = p.course; jour = if (libre) -1 else la?.j ?: -1; km = if (libre) c?.km ?: 0.0 else la?.km ?: -1.0; hors = !libre && la != null && !la.sur
        fil = ajouterFil(fil, m.lon, m.lat, m.quand); tenter()
    }

    private fun vitesse(t: Long) = if (immobile && recents.isNotEmpty()) doubleArrayOf(0.0, 0.0) else vitesse(recents, t)
    fun tenter() {
        val f = fix ?: return; val t = tel.maintenant()
        if (arret || p.fin <= t || t < attente || (etape != Etape.RIEN && t - enCours < 60000)) return
        if (!doitPartir(dernier, Point(f.lon, f.lat, f.quand), vitesse(t), t, t < vuJusqua, yeux, p.course)) return
        enCours = t; if (accesFin > t + 300000) envoyer() else { etape = Etape.JETON; tel.poster("${p.origineJeton}/v1/token?key=${p.api}", "{\"grantType\":\"refresh_token\",\"refreshToken\":${json(refresh)}}", "", ++tour) }
    }
    // Le point que les autres liront, avant chiffrement.
    fun point(f: Mesure, v: DoubleArray?, regarde: Long) = "{\"prenom\":${json(p.prenom)},\"lat\":${f.lat},\"lon\":${f.lon},\"alt\":${if (f.alt.isNaN()) "null" else f.alt.roundToLong().toString()},\"precision\":${f.precision.roundToLong()},\"quand\":${f.quand},\"jour\":${if (jour < 0) "null" else jour.toString()},\"km\":${if (km < 0) "null" else (round(km * 100) / 100).toString()},\"hors\":$hors,\"fil\":${json(fil)},\"etat\":\"marche\"" +
        (if (p.lance > 0) ",\"lance\":${p.lance},\"jourLance\":${if (p.jourLance < 0) "null" else p.jourLance.toString()}" else "") + (if (v != null) ",\"v\":${vecteur(v)}" else "") + (if (regarde > 0) ",\"regarde\":$regarde" else "") + "}"
    private fun envoyer() {
        val f = fix!!; val t = tel.maintenant(); val v = vitesse(t); val regarde = if (yeux) t + REGARD else 0; val racine = "projects/${p.projet}/databases/(default)/documents"
        val corps = tel.chiffrer(p.cle, "${p.id}|position|${p.uid}", point(f, v, regarde)); if (corps.isEmpty()) return rate("La position n’a pas pu être chiffrée.")
        essai = Envoi(t, f.quand, f.lon, f.lat, v, regarde); etape = Etape.ENVOI
        tel.poster("${p.origineBase}/v1/$racine:commit", "{\"writes\":[{\"update\":{\"name\":${json("$racine/groupes/${p.id}/positions/${p.uid}")},\"fields\":{\"proches\":{\"booleanValue\":${p.proches}},\"corps\":{\"bytesValue\":\"$corps\"}}},\"updateTransforms\":[{\"fieldPath\":\"recu\",\"setToServerValue\":\"REQUEST_TIME\"}]}]}", acces, ++tour)
    }
    private fun rate(texte: String) { etape = Etape.RIEN; echec = texte; attente = tel.maintenant() + if (p.course) 10000 else 30000; tel.partageChange() }

    // La réponse à `poster`. `statut` 0 : pas de réseau.
    fun recue(numero: Int, statut: Int, texte: String) {
        if (numero != tour) return // trop tard : une autre demande est partie depuis
        val etait = etape; etape = Etape.RIEN
        if (etait == Etape.REGARDS) { if (statut == 200) lireRegards(texte); return }
        if (statut != 200) {
            if (statut == 401 || statut == 403 || (statut == 400 && Regex("TOKEN|USER_").containsMatchIn(texte))) {
                if (etait == Etape.ENVOI && statut == 401 && accesFin > 0) { accesFin = 0; return tenter() } // jeton périmé avant l'heure : un neuf, une fois
                arret = true; echec = ""; tel.partageChange(); return
            }
            return rate(if (statut == 0) "Pas de réseau." else "Le serveur ne répond pas.")
        }
        if (etait == Etape.JETON) {
            acces = champ(texte, "id_token") ?: return rate("Le serveur ne répond pas."); accesFin = tel.maintenant() + (champ(texte, "expires_in")?.toLongOrNull() ?: 3600) * 1000
            champ(texte, "refresh_token")?.let { if (it != refresh) { refresh = it; tel.garder("partage", Passeport(p.id, p.uid, p.prenom, p.fin, p.proches, p.course, p.lance, p.jourLance, fil, p.cle, it, p.api, p.projet, p.origineJeton, p.origineBase).texte(), true) } }
            return envoyer()
        }
        dernier = essai; echec = ""; tel.partageChange()
        // Qui regarde ? L'antenne est déjà réveillée, la question ne coûte presque rien. Carte ouverte devant moi, l'écran le sait déjà.
        if (!yeux) { etape = Etape.REGARDS; enCours = tel.maintenant(); tel.poster("${p.origineBase}/v1/projects/${p.projet}/databases/(default)/documents/groupes/${p.id}:runQuery", "{\"structuredQuery\":{\"from\":[{\"collectionId\":\"positions\"}],\"limit\":12}}", acces, ++tour) }
    }
    private fun lireRegards(texte: String) {
        var max = 0L; val noms = Regex("\"name\"\\s*:\\s*\"[^\"]*/positions/([^\"/]+)\"").findAll(texte).toList()
        for ((i, n) in noms.withIndex()) {
            val uid = n.groupValues[1]; if (uid == p.uid) continue
            val corps = champ(texte.substring(n.range.last, noms.getOrNull(i + 1)?.range?.first ?: texte.length), "bytesValue") ?: continue
            max = max(max, Regex("\"regarde\":(\\d+)").find(tel.dechiffrer(p.cle, "${p.id}|position|$uid", corps))?.groupValues?.get(1)?.toLongOrNull() ?: 0)
        }
        vus(max)
    }
}
