#import <Foundation/NSArray.h>
#import <Foundation/NSDictionary.h>
#import <Foundation/NSError.h>
#import <Foundation/NSObject.h>
#import <Foundation/NSSet.h>
#import <Foundation/NSString.h>
#import <Foundation/NSValue.h>

@class MoteurPartageCompteur, MoteurPartageEnvoi, MoteurPartageKotlinDoubleArray, MoteurPartageKotlinDoubleIterator, MoteurPartageKotlinLongArray, MoteurPartageKotlinLongIterator, MoteurPartageKotlinPair<__covariant A, __covariant B>, MoteurPartageMesure, MoteurPartageMesureCompanion, MoteurPartagePasseport, MoteurPartagePasseportCompanion, MoteurPartagePoint;

@protocol MoteurPartageKotlinIterator, MoteurPartageTelephone;

NS_ASSUME_NONNULL_BEGIN
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wunknown-warning-option"
#pragma clang diagnostic ignored "-Wincompatible-property-type"
#pragma clang diagnostic ignored "-Wnullability"

#pragma push_macro("_Nullable_result")
#if !__has_feature(nullability_nullable_result)
#undef _Nullable_result
#define _Nullable_result _Nullable
#endif

__attribute__((swift_name("KotlinBase")))
@interface MoteurPartageBase : NSObject
- (instancetype)init __attribute__((unavailable));
+ (instancetype)new __attribute__((unavailable));
+ (void)initialize __attribute__((objc_requires_super));
@end

@interface MoteurPartageBase (MoteurPartageBaseCopying) <NSCopying>
@end

__attribute__((swift_name("KotlinMutableSet")))
@interface MoteurPartageMutableSet<ObjectType> : NSMutableSet<ObjectType>
@end

__attribute__((swift_name("KotlinMutableDictionary")))
@interface MoteurPartageMutableDictionary<KeyType, ObjectType> : NSMutableDictionary<KeyType, ObjectType>
@end

@interface NSError (NSErrorMoteurPartageKotlinException)
@property (readonly) id _Nullable kotlinException;
@end

__attribute__((swift_name("KotlinNumber")))
@interface MoteurPartageNumber : NSNumber
- (instancetype)initWithChar:(char)value __attribute__((unavailable));
- (instancetype)initWithUnsignedChar:(unsigned char)value __attribute__((unavailable));
- (instancetype)initWithShort:(short)value __attribute__((unavailable));
- (instancetype)initWithUnsignedShort:(unsigned short)value __attribute__((unavailable));
- (instancetype)initWithInt:(int)value __attribute__((unavailable));
- (instancetype)initWithUnsignedInt:(unsigned int)value __attribute__((unavailable));
- (instancetype)initWithLong:(long)value __attribute__((unavailable));
- (instancetype)initWithUnsignedLong:(unsigned long)value __attribute__((unavailable));
- (instancetype)initWithLongLong:(long long)value __attribute__((unavailable));
- (instancetype)initWithUnsignedLongLong:(unsigned long long)value __attribute__((unavailable));
- (instancetype)initWithFloat:(float)value __attribute__((unavailable));
- (instancetype)initWithDouble:(double)value __attribute__((unavailable));
- (instancetype)initWithBool:(BOOL)value __attribute__((unavailable));
- (instancetype)initWithInteger:(NSInteger)value __attribute__((unavailable));
- (instancetype)initWithUnsignedInteger:(NSUInteger)value __attribute__((unavailable));
+ (instancetype)numberWithChar:(char)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedChar:(unsigned char)value __attribute__((unavailable));
+ (instancetype)numberWithShort:(short)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedShort:(unsigned short)value __attribute__((unavailable));
+ (instancetype)numberWithInt:(int)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedInt:(unsigned int)value __attribute__((unavailable));
+ (instancetype)numberWithLong:(long)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedLong:(unsigned long)value __attribute__((unavailable));
+ (instancetype)numberWithLongLong:(long long)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedLongLong:(unsigned long long)value __attribute__((unavailable));
+ (instancetype)numberWithFloat:(float)value __attribute__((unavailable));
+ (instancetype)numberWithDouble:(double)value __attribute__((unavailable));
+ (instancetype)numberWithBool:(BOOL)value __attribute__((unavailable));
+ (instancetype)numberWithInteger:(NSInteger)value __attribute__((unavailable));
+ (instancetype)numberWithUnsignedInteger:(NSUInteger)value __attribute__((unavailable));
@end

__attribute__((swift_name("KotlinByte")))
@interface MoteurPartageByte : MoteurPartageNumber
- (instancetype)initWithChar:(char)value;
+ (instancetype)numberWithChar:(char)value;
@end

__attribute__((swift_name("KotlinUByte")))
@interface MoteurPartageUByte : MoteurPartageNumber
- (instancetype)initWithUnsignedChar:(unsigned char)value;
+ (instancetype)numberWithUnsignedChar:(unsigned char)value;
@end

__attribute__((swift_name("KotlinShort")))
@interface MoteurPartageShort : MoteurPartageNumber
- (instancetype)initWithShort:(short)value;
+ (instancetype)numberWithShort:(short)value;
@end

__attribute__((swift_name("KotlinUShort")))
@interface MoteurPartageUShort : MoteurPartageNumber
- (instancetype)initWithUnsignedShort:(unsigned short)value;
+ (instancetype)numberWithUnsignedShort:(unsigned short)value;
@end

__attribute__((swift_name("KotlinInt")))
@interface MoteurPartageInt : MoteurPartageNumber
- (instancetype)initWithInt:(int)value;
+ (instancetype)numberWithInt:(int)value;
@end

__attribute__((swift_name("KotlinUInt")))
@interface MoteurPartageUInt : MoteurPartageNumber
- (instancetype)initWithUnsignedInt:(unsigned int)value;
+ (instancetype)numberWithUnsignedInt:(unsigned int)value;
@end

__attribute__((swift_name("KotlinLong")))
@interface MoteurPartageLong : MoteurPartageNumber
- (instancetype)initWithLongLong:(long long)value;
+ (instancetype)numberWithLongLong:(long long)value;
@end

__attribute__((swift_name("KotlinULong")))
@interface MoteurPartageULong : MoteurPartageNumber
- (instancetype)initWithUnsignedLongLong:(unsigned long long)value;
+ (instancetype)numberWithUnsignedLongLong:(unsigned long long)value;
@end

__attribute__((swift_name("KotlinFloat")))
@interface MoteurPartageFloat : MoteurPartageNumber
- (instancetype)initWithFloat:(float)value;
+ (instancetype)numberWithFloat:(float)value;
@end

__attribute__((swift_name("KotlinDouble")))
@interface MoteurPartageDouble : MoteurPartageNumber
- (instancetype)initWithDouble:(double)value;
+ (instancetype)numberWithDouble:(double)value;
@end

__attribute__((swift_name("KotlinBoolean")))
@interface MoteurPartageBoolean : MoteurPartageNumber
- (instancetype)initWithBool:(BOOL)value;
+ (instancetype)numberWithBool:(BOOL)value;
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Altimetre")))
@interface MoteurPartageAltimetre : MoteurPartageBase
- (instancetype)init __attribute__((swift_name("init()"))) __attribute__((objc_designated_initializer));
+ (instancetype)new __attribute__((availability(swift, unavailable, message="use object initializers instead")));
- (MoteurPartageKotlinPair<MoteurPartageDouble *, MoteurPartageBoolean *> *)fondreGps:(double)gps precisionV:(double)precisionV quand:(int64_t)quand __attribute__((swift_name("fondre(gps:precisionV:quand:)")));
- (void)hauteurM:(double)m quand:(int64_t)quand neuf:(BOOL)neuf __attribute__((swift_name("hauteur(m:quand:neuf:)")));
- (void)pressionHpa:(double)hpa quand:(int64_t)quand __attribute__((swift_name("pression(hpa:quand:)")));
@property (readonly) BOOL frais __attribute__((swift_name("frais")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Compteur")))
@interface MoteurPartageCompteur : MoteurPartageBase
- (instancetype)initWithDebut:(int64_t)debut type:(NSString *)type libre:(BOOL)libre j:(int32_t)j trace:(NSString *)trace __attribute__((swift_name("init(debut:type:libre:j:trace:)"))) __attribute__((objc_designated_initializer));
- (BOOL)avancerM:(MoteurPartageMesure *)m __attribute__((swift_name("avancer(m:)")));
- (void)changerTraceTrace:(NSString *)trace __attribute__((swift_name("changerTrace(trace:)")));
- (void)pauseOui:(BOOL)oui quand:(int64_t)quand __attribute__((swift_name("pause(oui:quand:)")));
@property (readonly) BOOL auBout __attribute__((swift_name("auBout")));
@property (readonly) int64_t debut __attribute__((swift_name("debut")));
@property (readonly) int64_t dernier __attribute__((swift_name("dernier")));
@property (readonly) double dmoins __attribute__((swift_name("dmoins")));
@property (readonly) double dplus __attribute__((swift_name("dplus")));
@property (readonly) BOOL enPause __attribute__((swift_name("enPause")));
@property (readonly) double estime __attribute__((swift_name("estime")));
@property (readonly) double km __attribute__((swift_name("km")));
@property (readonly) double mouvement __attribute__((swift_name("mouvement")));
@property (readonly) NSMutableArray<MoteurPartageKotlinLongArray *> *pauses __attribute__((swift_name("pauses")));
@property (readonly) int32_t points __attribute__((swift_name("points")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Envoi")))
@interface MoteurPartageEnvoi : MoteurPartageBase
- (instancetype)initWithT:(int64_t)t quand:(int64_t)quand lon:(double)lon lat:(double)lat v:(MoteurPartageKotlinDoubleArray * _Nullable)v regarde:(int64_t)regarde __attribute__((swift_name("init(t:quand:lon:lat:v:regarde:)"))) __attribute__((objc_designated_initializer));
@property (readonly) double lat __attribute__((swift_name("lat")));
@property (readonly) double lon __attribute__((swift_name("lon")));
@property (readonly) int64_t quand __attribute__((swift_name("quand")));
@property (readonly) int64_t regarde __attribute__((swift_name("regarde")));
@property (readonly) int64_t t __attribute__((swift_name("t")));
@property (readonly) MoteurPartageKotlinDoubleArray * _Nullable v __attribute__((swift_name("v")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Guide")))
@interface MoteurPartageGuide : MoteurPartageBase
- (instancetype)initWithTrace:(NSString *)trace jour:(int32_t)jour textes:(NSString *)textes __attribute__((swift_name("init(trace:jour:textes:)"))) __attribute__((objc_designated_initializer));
- (MoteurPartageKotlinPair<NSString *, NSString *> * _Nullable)mesureM:(MoteurPartageMesure *)m __attribute__((swift_name("mesure(m:)")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Mesure")))
@interface MoteurPartageMesure : MoteurPartageBase
- (instancetype)initWithN:(int32_t)n quand:(int64_t)quand lon:(double)lon lat:(double)lat precision:(double)precision alt:(double)alt baro:(BOOL)baro __attribute__((swift_name("init(n:quand:lon:lat:precision:alt:baro:)"))) __attribute__((objc_designated_initializer));
@property (class, readonly, getter=companion) MoteurPartageMesureCompanion *companion __attribute__((swift_name("companion")));
- (NSString *)ligne __attribute__((swift_name("ligne()")));
@property (readonly) double alt __attribute__((swift_name("alt")));
@property (readonly) BOOL baro __attribute__((swift_name("baro")));
@property (readonly) double lat __attribute__((swift_name("lat")));
@property (readonly) double lon __attribute__((swift_name("lon")));
@property (readonly) int32_t n __attribute__((swift_name("n")));
@property (readonly) double precision __attribute__((swift_name("precision")));
@property (readonly) int64_t quand __attribute__((swift_name("quand")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Mesure.Companion")))
@interface MoteurPartageMesureCompanion : MoteurPartageBase
+ (instancetype)alloc __attribute__((unavailable));
+ (instancetype)allocWithZone:(struct _NSZone *)zone __attribute__((unavailable));
+ (instancetype)companion __attribute__((swift_name("init()")));
@property (class, readonly, getter=shared) MoteurPartageMesureCompanion *shared __attribute__((swift_name("shared")));
- (MoteurPartageMesure * _Nullable)lireLigne:(NSString *)ligne __attribute__((swift_name("lire(ligne:)")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Moteur")))
@interface MoteurPartageMoteur : MoteurPartageBase
- (instancetype)initWithTel:(id<MoteurPartageTelephone>)tel __attribute__((swift_name("init(tel:)"))) __attribute__((objc_designated_initializer));
- (void)activiteDebut:(int64_t)debut type:(NSString *)type libre:(BOOL)libre j:(int32_t)j pauses:(NSString *)pauses trace:(NSString *)trace arrivee:(NSString *)arrivee __attribute__((swift_name("activite(debut:type:libre:j:pauses:trace:arrivee:)")));
- (void)arreterJ:(int32_t)j __attribute__((swift_name("arreter(j:)")));
- (void)couper __attribute__((swift_name("couper()")));
- (NSString *)etatPartage __attribute__((swift_name("etatPartage()")));
- (void)finActivite __attribute__((swift_name("finActivite()")));
- (NSString *)gardee __attribute__((swift_name("gardee()")));
- (void)guiderTrace:(NSString *)trace jour:(int32_t)jour textes:(NSString *)textes __attribute__((swift_name("guider(trace:jour:textes:)")));
- (void)hauteurM:(double)m neuf:(BOOL)neuf __attribute__((swift_name("hauteur(m:neuf:)")));
- (void)immobileOui:(BOOL)oui __attribute__((swift_name("immobile(oui:)")));
- (NSString *)lireApres:(int32_t)apres depuis:(int64_t)depuis max:(int32_t)max __attribute__((swift_name("lire(apres:depuis:max:)")));
- (void)partagerP:(MoteurPartagePasseport *)p __attribute__((swift_name("partager(p:)")));
- (void)pauseOui:(BOOL)oui quand:(int64_t)quand __attribute__((swift_name("pause(oui:quand:)")));
- (MoteurPartageMesure * _Nullable)positionLon:(double)lon lat:(double)lat precision:(double)precision alt:(double)alt precisionV:(double)precisionV quand:(int64_t)quand __attribute__((swift_name("position(lon:lat:precision:alt:precisionV:quand:)")));
- (void)premierPlanOui:(BOOL)oui __attribute__((swift_name("premierPlan(oui:)")));
- (void)pressionHpa:(double)hpa __attribute__((swift_name("pression(hpa:)")));
- (void)recueTour:(int32_t)tour statut:(int32_t)statut texte:(NSString *)texte __attribute__((swift_name("recue(tour:statut:texte:)")));
- (void)regarderOui:(BOOL)oui __attribute__((swift_name("regarder(oui:)")));
- (BOOL)reprendre __attribute__((swift_name("reprendre()")));
- (int32_t)suivre __attribute__((swift_name("suivre()")));
- (BOOL)tic __attribute__((swift_name("tic()")));
- (void)vusJusqua:(int64_t)jusqua __attribute__((swift_name("vus(jusqua:)")));
@property (readonly) BOOL activite __attribute__((swift_name("activite")));
@property (readonly) MoteurPartageCompteur * _Nullable compte __attribute__((swift_name("compte")));
@property (readonly) BOOL enPause __attribute__((swift_name("enPause")));
@property (readonly) BOOL gpsVoulu __attribute__((swift_name("gpsVoulu")));
@property (readonly) int32_t numero __attribute__((swift_name("numero")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Passeport")))
@interface MoteurPartagePasseport : MoteurPartageBase
- (instancetype)initWithId:(NSString *)id uid:(NSString *)uid prenom:(NSString *)prenom fin:(int64_t)fin proches:(BOOL)proches course:(BOOL)course lance:(int64_t)lance jourLance:(int32_t)jourLance fil:(NSString *)fil cle:(NSString *)cle jeton:(NSString *)jeton api:(NSString *)api projet:(NSString *)projet origineJeton:(NSString *)origineJeton origineBase:(NSString *)origineBase __attribute__((swift_name("init(id:uid:prenom:fin:proches:course:lance:jourLance:fil:cle:jeton:api:projet:origineJeton:origineBase:)"))) __attribute__((objc_designated_initializer));
@property (class, readonly, getter=companion) MoteurPartagePasseportCompanion *companion __attribute__((swift_name("companion")));
- (NSString *)texte __attribute__((swift_name("texte()")));
@property (readonly) NSString *api __attribute__((swift_name("api")));
@property (readonly) NSString *cle __attribute__((swift_name("cle")));
@property (readonly) BOOL course __attribute__((swift_name("course")));
@property (readonly) NSString *fil __attribute__((swift_name("fil")));
@property (readonly) int64_t fin __attribute__((swift_name("fin")));
@property (readonly) NSString *id __attribute__((swift_name("id")));
@property (readonly) NSString *jeton __attribute__((swift_name("jeton")));
@property (readonly) int32_t jourLance __attribute__((swift_name("jourLance")));
@property (readonly) int64_t lance __attribute__((swift_name("lance")));
@property (readonly) NSString *origineBase __attribute__((swift_name("origineBase")));
@property (readonly) NSString *origineJeton __attribute__((swift_name("origineJeton")));
@property (readonly) NSString *prenom __attribute__((swift_name("prenom")));
@property (readonly) BOOL proches __attribute__((swift_name("proches")));
@property (readonly) NSString *projet __attribute__((swift_name("projet")));
@property (readonly) NSString *uid __attribute__((swift_name("uid")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Passeport.Companion")))
@interface MoteurPartagePasseportCompanion : MoteurPartageBase
+ (instancetype)alloc __attribute__((unavailable));
+ (instancetype)allocWithZone:(struct _NSZone *)zone __attribute__((unavailable));
+ (instancetype)companion __attribute__((swift_name("init()")));
@property (class, readonly, getter=shared) MoteurPartagePasseportCompanion *shared __attribute__((swift_name("shared")));
- (MoteurPartagePasseport * _Nullable)lireT:(NSString *)t __attribute__((swift_name("lire(t:)")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("Point")))
@interface MoteurPartagePoint : MoteurPartageBase
- (instancetype)initWithLon:(double)lon lat:(double)lat quand:(int64_t)quand __attribute__((swift_name("init(lon:lat:quand:)"))) __attribute__((objc_designated_initializer));
@property (readonly) double lat __attribute__((swift_name("lat")));
@property (readonly) double lon __attribute__((swift_name("lon")));
@property (readonly) int64_t quand __attribute__((swift_name("quand")));
@end

__attribute__((swift_name("Telephone")))
@protocol MoteurPartageTelephone
@required
- (void)ajouterLigneLigne:(NSString *)ligne __attribute__((swift_name("ajouterLigne(ligne:)")));
- (void)alerterTitre:(NSString *)titre texte:(NSString *)texte __attribute__((swift_name("alerter(titre:texte:)")));
- (NSString *)chiffrerCle:(NSString *)cle contexte:(NSString *)contexte texte:(NSString *)texte __attribute__((swift_name("chiffrer(cle:contexte:texte:)")));
- (NSString *)dechiffrerCle:(NSString *)cle contexte:(NSString *)contexte corps:(NSString *)corps __attribute__((swift_name("dechiffrer(cle:contexte:corps:)")));
- (void)garderNom:(NSString *)nom valeur:(NSString *)valeur secret:(BOOL)secret __attribute__((swift_name("garder(nom:valeur:secret:)")));
- (NSString *)lireNom:(NSString *)nom secret:(BOOL)secret __attribute__((swift_name("lire(nom:secret:)")));
- (NSString *)lireJournal __attribute__((swift_name("lireJournal()")));
- (int64_t)maintenant __attribute__((swift_name("maintenant()")));
- (void)partageChange __attribute__((swift_name("partageChange()")));
- (void)posterUrl:(NSString *)url corps:(NSString *)corps jeton:(NSString *)jeton tour:(int32_t)tour __attribute__((swift_name("poster(url:corps:jeton:tour:)")));
- (void)regler __attribute__((swift_name("regler()")));
- (void)viderJournal __attribute__((swift_name("viderJournal()")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("DirectKt")))
@interface MoteurPartageDirectKt : MoteurPartageBase
+ (NSString *)ajouterFilFil:(NSString *)fil lon:(double)lon lat:(double)lat quand:(int64_t)quand __attribute__((swift_name("ajouterFil(fil:lon:lat:quand:)")));
+ (BOOL)doitPartirD:(MoteurPartageEnvoi * _Nullable)d x:(MoteurPartagePoint *)x v:(MoteurPartageKotlinDoubleArray * _Nullable)v maintenant:(int64_t)maintenant vu:(BOOL)vu yeux:(BOOL)yeux course:(BOOL)course __attribute__((swift_name("doitPartir(d:x:v:maintenant:vu:yeux:course:)")));
+ (MoteurPartageKotlinDoubleArray * _Nullable)vitesseL:(NSArray<MoteurPartagePoint *> *)l maintenant:(int64_t)maintenant __attribute__((swift_name("vitesse(l:maintenant:)")));
@property (class, readonly) int64_t REGARD __attribute__((swift_name("REGARD")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("KotlinPair")))
@interface MoteurPartageKotlinPair<__covariant A, __covariant B> : MoteurPartageBase
- (instancetype)initWithFirst:(A _Nullable)first second:(B _Nullable)second __attribute__((swift_name("init(first:second:)"))) __attribute__((objc_designated_initializer));
- (MoteurPartageKotlinPair<A, B> *)doCopyFirst:(A _Nullable)first second:(B _Nullable)second __attribute__((swift_name("doCopy(first:second:)")));
- (BOOL)equalsOther:(id _Nullable)other __attribute__((swift_name("equals(other:)")));
- (int32_t)hashCode __attribute__((swift_name("hashCode()")));
- (NSString *)toString __attribute__((swift_name("toString()")));
@property (readonly) A _Nullable first __attribute__((swift_name("first")));
@property (readonly) B _Nullable second __attribute__((swift_name("second")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("KotlinLongArray")))
@interface MoteurPartageKotlinLongArray : MoteurPartageBase
+ (instancetype)arrayWithSize:(int32_t)size __attribute__((swift_name("init(size:)")));
+ (instancetype)arrayWithSize:(int32_t)size init:(MoteurPartageLong *(^)(MoteurPartageInt *))init __attribute__((swift_name("init(size:init:)")));
+ (instancetype)alloc __attribute__((unavailable));
+ (instancetype)allocWithZone:(struct _NSZone *)zone __attribute__((unavailable));
- (int64_t)getIndex:(int32_t)index __attribute__((swift_name("get(index:)")));
- (MoteurPartageKotlinLongIterator *)iterator __attribute__((swift_name("iterator()")));
- (void)setIndex:(int32_t)index value:(int64_t)value __attribute__((swift_name("set(index:value:)")));
@property (readonly) int32_t size __attribute__((swift_name("size")));
@end

__attribute__((objc_subclassing_restricted))
__attribute__((swift_name("KotlinDoubleArray")))
@interface MoteurPartageKotlinDoubleArray : MoteurPartageBase
+ (instancetype)arrayWithSize:(int32_t)size __attribute__((swift_name("init(size:)")));
+ (instancetype)arrayWithSize:(int32_t)size init:(MoteurPartageDouble *(^)(MoteurPartageInt *))init __attribute__((swift_name("init(size:init:)")));
+ (instancetype)alloc __attribute__((unavailable));
+ (instancetype)allocWithZone:(struct _NSZone *)zone __attribute__((unavailable));
- (double)getIndex:(int32_t)index __attribute__((swift_name("get(index:)")));
- (MoteurPartageKotlinDoubleIterator *)iterator __attribute__((swift_name("iterator()")));
- (void)setIndex:(int32_t)index value:(double)value __attribute__((swift_name("set(index:value:)")));
@property (readonly) int32_t size __attribute__((swift_name("size")));
@end

__attribute__((swift_name("KotlinIterator")))
@protocol MoteurPartageKotlinIterator
@required
- (BOOL)hasNext __attribute__((swift_name("hasNext()")));
- (id _Nullable)next __attribute__((swift_name("next()")));
@end

__attribute__((swift_name("KotlinLongIterator")))
@interface MoteurPartageKotlinLongIterator : MoteurPartageBase <MoteurPartageKotlinIterator>
- (instancetype)init __attribute__((swift_name("init()"))) __attribute__((objc_designated_initializer));
+ (instancetype)new __attribute__((availability(swift, unavailable, message="use object initializers instead")));
- (MoteurPartageLong *)next __attribute__((swift_name("next()")));
- (int64_t)nextLong __attribute__((swift_name("nextLong()")));
@end

__attribute__((swift_name("KotlinDoubleIterator")))
@interface MoteurPartageKotlinDoubleIterator : MoteurPartageBase <MoteurPartageKotlinIterator>
- (instancetype)init __attribute__((swift_name("init()"))) __attribute__((objc_designated_initializer));
+ (instancetype)new __attribute__((availability(swift, unavailable, message="use object initializers instead")));
- (MoteurPartageDouble *)next __attribute__((swift_name("next()")));
- (double)nextDouble __attribute__((swift_name("nextDouble()")));
@end

#pragma pop_macro("_Nullable_result")
#pragma clang diagnostic pop
NS_ASSUME_NONNULL_END
