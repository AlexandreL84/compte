import {Injectable} from "@angular/core";
import {createClient} from "@supabase/supabase-js";
import {EMPTY, expand, forkJoin, from, map, Observable, reduce, switchMap} from "rxjs";
import {environment} from "../../../environments/environment";
import {Banque, BanqueAbregee, Utilisateur} from "../../model/banque.model";
import {Compte, LigneBilan} from "../../model/compte.model";
import {Droit} from "../../model/droit.enum";
import {CompteProche} from "../../model/compte-proche.model";
import {LigneBilanCategorie, LigneBilanLibelle} from "../../model/bilan.model";
import {DiffereUtilisateur, SoldesCompte} from "../../model/soldes-compte.model";
import {Suggestions} from "../../model/suggestions.model";
import {Emprunt} from "../../model/emprunt.model";
import {OperationCourante} from "../../model/operation-courante.model";
import {Operation} from "../../model/operation.model";
import {OperationImportee} from "../../model/operation-importee.model";
import {NombreOperations} from "../../model/nombre-operations.model";
import {CorrespondanceLibelle} from "../../model/correspondance-libelle.model";
import {FiltresOperations} from "../../model/filtres-operations.model";
import {PageOperations} from "../../model/page-operations.model";
import {TotauxOperations} from "../../model/totaux-operations.model";
import {CleColonneResultat} from "../../model/colonne-tableau.model";
import {TriTableau} from "../../model/tri-tableau.model";

const COLONNES_OPERATION = "id,date,libelle,categorie,commentaire,debit,credit,verif,differe,differe_mois_suivant,virement_id,virements(compte_source_id,compte_destination_id),emprunts(id)";
const COLONNES_EMPRUNT = "id,compte_id,date,libelle,categorie,credit,amortissement,interet,assurances,verif,archive,operation_id";

function verifie<Reponse extends {data: unknown; error: unknown}>(reponse: Reponse): Reponse["data"] {
    if (reponse.error) {
        throw reponse.error;
    }
    return reponse.data;
}

// Nombre de lignes d'une requête de comptage (count exact, sans données).
function verifieCompte(reponse: {count: number | null; error: unknown}): number {
    if (reponse.error) {
        throw reponse.error;
    }
    return reponse.count ?? 0;
}

@Injectable({providedIn: "root"})
export class CompteService {
    private db = createClient(environment.supabaseUrl, environment.supabaseKey);

    connexion(email: string, motDePasse: string) {
        return from(this.db.auth.signInWithPassword({email, password: motDePasse})).pipe(map(verifie));
    }

    deconnexion() {
        return from(this.db.auth.signOut());
    }

    // Catégorie proposée pour un libellé : table de correspondance, sinon la plus utilisée sur le compte (null si aucune).
    categorieSuggeree(compte: string, libelle: string): Observable<string | null> {
        return from(this.db.rpc("categorie_suggeree", {compte, saisie: libelle})).pipe(map(reponse => (verifie(reponse) as string | null) ?? null));
    }

    // Catégories proposées pour plusieurs libellés (import) : la plus utilisée sur le compte pour chacun.
    categoriesSuggerees(compte: string, libelles: string[]): Observable<{libelle: string; categorie: string | null}[]> {
        return from(this.db.rpc("categories_suggerees", {compte, libelles})).pipe(map(reponse => (verifie(reponse) ?? []) as {libelle: string; categorie: string | null}[]));
    }

    // Ajoute plusieurs opérations au compte en une fois (import).
    ajouterOperations(compte: string, operations: OperationImportee[]) {
        return from(this.db.from("operations").insert(operations.map(operation => ({...operation, compte_id: compte})))).pipe(map(verifie));
    }

    // Vrai si le compte a au moins une opération à traiter (ni pointée, ni en différé, ni en différé mois suivant), toutes années.
    avecATraiter(compte: string): Observable<boolean> {
        const requete = this.db.from("operations").select("id", {count: "exact", head: true}).eq("compte_id", compte).eq("verif", false).is("differe", null).is("differe_mois_suivant", null);
        return from(requete).pipe(map(reponse => verifieCompte(reponse) > 0));
    }

    // Nombre d'opérations du compte, dont les virements.
    nombreOperations(compte: string): Observable<NombreOperations> {
        return forkJoin([
            from(this.db.from("operations").select("id", {count: "exact", head: true}).eq("compte_id", compte)),
            from(this.db.from("operations").select("id", {count: "exact", head: true}).eq("compte_id", compte).not("virement_id", "is", null)),
        ]).pipe(map(([tout, virements]) => ({total: verifieCompte(tout), virements: verifieCompte(virements)})));
    }

    // Supprime toutes les opérations du compte (les virements entraînent leur écriture sur l'autre compte).
    supprimerOperationsCompte(compte: string) {
        return from(this.db.from("operations").delete().eq("compte_id", compte)).pipe(map(verifie));
    }

    // Correspondances des libellés de banque, par libellé de banque.
    correspondances(): Observable<CorrespondanceLibelle[]> {
        return from(this.db.from("correspondances_libelles").select("id,libelle_banque,libelle,categorie").order("libelle_banque")).pipe(
            map(reponse => (verifie(reponse) ?? []) as CorrespondanceLibelle[])
        );
    }

    // Ajoute des libellés de banque (import) ; ceux déjà présents sont ignorés.
    ajouterCorrespondances(lignes: CorrespondanceLibelle[]) {
        return from(this.db.rpc("ajouter_correspondances", {lignes})).pipe(map(verifie));
    }

    // Enregistre la liste complète des correspondances (lignes retirées supprimées, nouvelles ajoutées).
    enregistrerCorrespondances(lignes: CorrespondanceLibelle[]) {
        return from(this.db.rpc("enregistrer_correspondances", {lignes})).pipe(map(verifie));
    }

    // Identifiant de l'utilisateur connecté (null sans session).
    utilisateurConnecte(): Observable<string | null> {
        return from(this.db.auth.getSession()).pipe(map(reponse => reponse.data.session?.user.id ?? null));
    }

    // Vrai si une session est ouverte.
    connecte(): Observable<boolean> {
        return from(this.db.auth.getSession()).pipe(map(reponse => !!reponse.data.session));
    }

    comptes(): Observable<Compte[]> {
        return from(this.db.auth.getSession()).pipe(
            map(reponse => {
                if (!reponse.data.session) {
                    throw new Error("Non connecté");
                }
                return reponse.data.session;
            }),
            switchMap(session =>
                forkJoin([
                    from(this.db.from("utilisateurs").select("compte_defaut").eq("user_id", session.user.id).maybeSingle()),
                    from(this.db.from("comptes").select("*, banques(nom)").order("libelle")),
                    from(this.db.from("acces").select("compte_id").eq("user_id", session.user.id).eq("favori", true)),
                ])
            ),
            map(([reponseUtilisateur, reponseComptes, reponseFavoris]) => {
                const compteDefaut = verifie(reponseUtilisateur)?.compte_defaut;
                const favoris = (verifie(reponseFavoris) ?? []).map(acces => acces.compte_id);
                return (verifie(reponseComptes) ?? []).map(compte => ({
                    id_table: String(compte.id),
                    libelle: compte.libelle,
                    banque: compte.banques?.nom ?? "Sans banque",
                    groupe: compte.groupe ?? "Sans groupe",
                    actif: compte.actif,
                    solde: 0,
                    defaut: compte.id === compteDefaut,
                    favori: favoris.includes(compte.id),
                }));
            })
        );
    }

    // Ajoute le compte aux favoris ou l'en retire ; renvoie le nouvel état.
    basculerFavori(compte: string): Observable<boolean> {
        return from(this.db.rpc("basculer_favori", {compte})).pipe(map(reponse => verifie(reponse) as boolean));
    }

    // Droit de l'utilisateur connecté ; consultation par défaut.
    droit(): Observable<Droit> {
        return from(this.db.auth.getSession()).pipe(
            switchMap(reponse =>
                from(
                    this.db
                        .from("utilisateurs")
                        .select("droit")
                        .eq("user_id", reponse.data.session?.user.id ?? "")
                        .maybeSingle()
                )
            ),
            map(reponse => (verifie(reponse)?.droit as Droit) ?? Droit.Consultation)
        );
    }

    // Une page du tableau : opérations de l'année, filtrées sur le texte (libellé, catégorie, commentaire ou début du montant),
    // le pointage et les différés.
    // Tri : colonne choisie dans le tableau (par défaut la date, la plus récente d'abord), puis date et id pour un ordre stable.
    // annee null : toutes les années (recherche par texte).
    pageOperationsAnnee(compte: string, annee: number | null, filtres: FiltresOperations, page: number, taille: number, tri: TriTableau<CleColonneResultat>): Observable<PageOperations> {
        let requete = this.db.from("operations").select(COLONNES_OPERATION, {count: "exact"}).eq("compte_id", compte);
        if (annee !== null) {
            requete = requete.gte("date", annee + "-01-01").lt("date", annee + 1 + "-01-01");
        }
        if (filtres.verif !== null) {
            requete = requete.eq("verif", filtres.verif);
        }
        if (filtres.differe !== null) {
            requete = requete.in("differe", filtres.differe);
        }
        if (filtres.suivant !== null) {
            requete = requete.in("differe_mois_suivant", filtres.suivant);
        }
        if (filtres.aTraiter) {
            requete = requete.eq("verif", false).is("differe", null).is("differe_mois_suivant", null);
        }
        const recherche = filtres.texte.trim();
        if (recherche) {
            // Valeur entre guillemets pour PostgREST : virgules et parenthèses restent du texte.
            const motif = '"*' + recherche.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '*"';
            const conditions = ["libelle.ilike." + motif, "categorie.ilike." + motif, "commentaire.ilike." + motif];
            // Nombre : montants qui commencent par ce nombre, au débit ou au crédit (190 → de 190,00 à 190,99 ; 190,2 → de 190,20 à 190,29).
            const nombre = recherche.replace(",", ".");
            if (/^[0-9]+(\.[0-9]+)?$/.test(nombre)) {
                const decimales = nombre.includes(".") ? nombre.split(".")[1].length : 0;
                const minimum = nombre;
                const maximum = (Number(nombre) + Math.pow(10, -decimales)).toFixed(decimales);
                for (const colonne of ["debit", "credit"]) {
                    // Montant à 0 exclu : « 0 » ne doit pas trouver tous les crédits (débit à 0) ni tous les débits.
                    conditions.push("and(" + colonne + ".gt.0," + colonne + ".gte." + minimum + "," + colonne + ".lt." + maximum + ")");
                }
            }
            requete = requete.or(conditions.join(","));
        }
        const debut = page * taille;
        requete = requete.order(tri.colonne, {ascending: tri.croissant});
        if (tri.colonne !== "date") {
            requete = requete.order("date", {ascending: false});
        }
        requete = requete.order("id", {ascending: false}).range(debut, debut + taille - 1);
        return from(requete).pipe(
            map(reponse => {
                const operations = (verifie(reponse) ?? []) as unknown as Operation[];
                return {operations, nombre: reponse.count ?? 0};
            })
        );
    }

    // annee null : toutes les années (recherche par texte).
    totauxOperations(compte: string, annee: number | null, filtres: FiltresOperations): Observable<TotauxOperations> {
        const parametres = {compte, annee, texte: filtres.texte, pointee: filtres.verif, differe_de: filtres.differe, suivant_de: filtres.suivant, a_traiter: filtres.aTraiter};
        return from(this.db.rpc("totaux_operations", parametres).single()).pipe(
            map(reponse => {
                const totaux = verifie(reponse) as TotauxOperations;
                return {nombre: Number(totaux.nombre), debit: Number(totaux.debit), credit: Number(totaux.credit)};
            })
        );
    }

    soldesCompte(compte: string): Observable<SoldesCompte> {
        return from(this.db.rpc("soldes_compte", {compte}).single()).pipe(map(reponse => verifie(reponse) as SoldesCompte));
    }

    differesCompte(compte: string): Observable<DiffereUtilisateur[]> {
        return from(this.db.rpc("differes_compte", {compte})).pipe(map(reponse => (verifie(reponse) ?? []) as DiffereUtilisateur[]));
    }

    suggestionsOperations(compte: string): Observable<Suggestions> {
        return from(this.db.rpc("suggestions_operations", {compte}).single()).pipe(map(reponse => verifie(reponse) as Suggestions));
    }

    // Libellés et catégories de tous les comptes de l'utilisateur (fenêtre « Libellés de banque »).
    suggestionsTousComptes(): Observable<Suggestions> {
        return from(this.db.rpc("suggestions_tous_comptes").single()).pipe(map(reponse => verifie(reponse) as Suggestions));
    }

    // Totaux par catégorie d'une année, et d'un mois (1 à 12) si choisi.
    bilanCategories(compte: string, annee: number, mois: number | null): Observable<LigneBilanCategorie[]> {
        return from(this.db.rpc("bilan_categories", {compte, annee, mois})).pipe(map(reponse => (verifie(reponse) ?? []) as LigneBilanCategorie[]));
    }

    // Totaux par libellé d'une catégorie, sur une année et un mois (1 à 12) si choisi.
    bilanLibelles(compte: string, annee: number, mois: number | null, categorie: string): Observable<LigneBilanLibelle[]> {
        return from(this.db.rpc("bilan_libelles", {compte, annee, mois, nom_categorie: categorie})).pipe(map(reponse => (verifie(reponse) ?? []) as LigneBilanLibelle[]));
    }

    // Opérations d'un mois (« AAAA-MM »), pour repérer les opérations courantes déjà saisies.
    operationsMois(compte: string, mois: string): Observable<Operation[]> {
        const [annee, numero] = mois.split("-").map(Number);
        const suivant = numero === 12 ? annee + 1 + "-01-01" : annee + "-" + String(numero + 1).padStart(2, "0") + "-01";
        const requete = this.db
            .from("operations")
            .select(COLONNES_OPERATION)
            .eq("compte_id", compte)
            .gte("date", mois + "-01")
            .lt("date", suivant);
        return from(requete).pipe(map(reponse => (verifie(reponse) ?? []) as unknown as Operation[]));
    }

    anneesOperations(compte: string): Observable<number[]> {
        return from(this.db.rpc("annees_operations", {compte})).pipe(map(reponse => (verifie(reponse) ?? []) as number[]));
    }

    ajouter(compte: string, operation: Operation) {
        return from(this.db.from("operations").insert({...operation, compte_id: compte})).pipe(map(verifie));
    }

    modifier(compte: string, operation: Operation) {
        // L'identifiant et les liens de virement et d'emprunt sont en lecture seule : ils ne sont pas renvoyés à la base.
        const saisie = {...operation};
        delete saisie.id;
        delete saisie.virement_id;
        delete saisie.virements;
        delete saisie.emprunts;
        return from(this.db.from("operations").update(saisie).eq("id", operation.id!).eq("compte_id", compte)).pipe(map(verifie));
    }

    supprimer(compte: string, id: number) {
        return from(this.db.from("operations").delete().eq("id", id).eq("compte_id", compte)).pipe(map(verifie));
    }

    // Différé (ou différé du mois suivant) pour l'utilisateur ; null retire le différé.
    // Une opération n'a qu'un seul différé : l'autre est toujours retiré.
    differer(id: number, utilisateur: string | null, moisSuivant: boolean) {
        const valeurs = {differe: moisSuivant ? null : utilisateur, differe_mois_suivant: moisSuivant ? utilisateur : null};
        return from(this.db.from("operations").update(valeurs).eq("id", id)).pipe(map(verifie));
    }

    pointer(compte: string, id: number, verif: boolean) {
        // Une opération pointée n'est plus en attente : le différé est retiré.
        const valeurs = verif ? {verif, differe: null, differe_mois_suivant: null} : {verif};
        return from(this.db.from("operations").update(valeurs).eq("id", id).eq("compte_id", compte)).pipe(map(verifie));
    }

    // Opérations du compte en différé (du mois en cours), toutes années, par date.
    operationsDifferees(compte: string): Observable<Operation[]> {
        return from(this.db.from("operations").select("id,date,libelle,categorie,debit,credit,differe").eq("compte_id", compte).not("differe", "is", null).order("date")).pipe(
            map(reponse => (verifie(reponse) ?? []) as Operation[])
        );
    }

    // Pointe les opérations données (celles listées à l'écran) et retire leur différé.
    pointerDifferes(compte: string, ids: number[]) {
        return from(this.db.from("operations").update({verif: true, differe: null}).eq("compte_id", compte).in("id", ids)).pipe(map(verifie));
    }

    comptesProches(): Observable<CompteProche[]> {
        return from(this.db.rpc("comptes_proches")).pipe(map(reponse => (verifie(reponse) ?? []) as CompteProche[]));
    }

    // Change les comptes (donc le sens), la date et le montant d'un virement existant.
    modifierVirement(lien: number, source: string, destination: string, operation: Operation) {
        return from(this.db.rpc("modifier_virement", {lien, source, vers: destination, jour: operation.date, montant: operation.debit})).pipe(map(verifie));
    }

    virement(source: string, destination: string, operation: Operation) {
        return from(this.db.rpc("virement", {source, vers: destination, jour: operation.date, montant: operation.debit})).pipe(map(verifie));
    }

    operationsCourantes(compte: string): Observable<OperationCourante[]> {
        const requete = this.db
            .from("operations_courantes")
            .select("*")
            .or("compte_id.eq." + compte + ",compte_destination_id.eq." + compte)
            .order("jour");
        return from(requete).pipe(
            map(
                reponse =>
                    (verifie(reponse) ?? []).map(operationCourante => ({
                        ...operationCourante,
                        compte_id: String(operationCourante.compte_id),
                        compte_destination_id: operationCourante.compte_destination_id && String(operationCourante.compte_destination_id),
                    })) as OperationCourante[]
            )
        );
    }

    creerOperationCourante(operationCourante: OperationCourante) {
        return from(this.db.from("operations_courantes").insert(operationCourante)).pipe(map(verifie));
    }

    modifierOperationCourante(operationCourante: OperationCourante) {
        const saisie: Partial<OperationCourante> = {...operationCourante};
        delete saisie.id;
        return from(this.db.from("operations_courantes").update(saisie).eq("id", operationCourante.id!)).pipe(map(verifie));
    }

    supprimerOperationCourante(id: number) {
        return from(this.db.from("operations_courantes").delete().eq("id", id)).pipe(map(verifie));
    }

    ajouterOperationsCourantes(ids: number[], mois: string) {
        return from(this.db.rpc("ajouter_operations_courantes", {ids, mois: mois + "-01"})).pipe(map(verifie));
    }

    definirCompteDefaut(compte: string) {
        return from(this.db.rpc("definir_compte_defaut", {compte})).pipe(map(verifie));
    }

    bilanGlobal(): Observable<LigneBilan[]> {
        return from(this.db.rpc("bilan_global")).pipe(map(reponse => (verifie(reponse) ?? []) as LigneBilan[]));
    }

    // Noms abrégés des banques (colonne abrege, script banques_abrege.sql).
    banquesAbregees(): Observable<BanqueAbregee[]> {
        return from(this.db.from("banques").select("nom,abrege")).pipe(map(reponse => (verifie(reponse) ?? []) as BanqueAbregee[]));
    }

    banques(): Observable<Banque[]> {
        return from(this.db.from("banques").select("id,nom").order("nom")).pipe(map(reponse => (verifie(reponse) ?? []) as Banque[]));
    }

    creerBanque(nom: string) {
        return from(this.db.from("banques").insert({nom})).pipe(map(verifie));
    }

    creerCompte(banque: number, nom: string, groupe: string) {
        return from(this.db.rpc("creer_compte", {banque, nom, nom_groupe: groupe})).pipe(map(verifie));
    }

    utilisateurs(compte: string): Observable<Utilisateur[]> {
        return from(this.db.rpc("utilisateurs_du_compte", {compte})).pipe(map(reponse => (verifie(reponse) ?? []) as Utilisateur[]));
    }

    // Emprunts non archivés de tous les comptes accessibles, du plus récent au plus ancien.
    emprunts(): Observable<Emprunt[]> {
        return this.pageEmprunts(0).pipe(
            expand((page, index) => (page.length === 1000 ? this.pageEmprunts((index + 1) * 1000) : EMPTY)),
            reduce((tous, page) => tous.concat(page), [] as Emprunt[])
        );
    }

    // Emprunts non archivés du compte, déjà ajoutés au compte ou non.
    empruntsDuCompte(compte: string): Observable<Emprunt[]> {
        const requete = this.db.from("emprunts").select(COLONNES_EMPRUNT).eq("compte_id", compte).eq("archive", false).order("date");
        return from(requete).pipe(map(reponse => this.versEmprunts(verifie(reponse))));
    }

    ajouterEmprunt(emprunt: Emprunt) {
        return from(this.db.from("emprunts").insert(this.saisieEmprunt(emprunt))).pipe(map(verifie));
    }

    modifierEmprunt(emprunt: Emprunt) {
        return from(this.db.from("emprunts").update(this.saisieEmprunt(emprunt)).eq("id", emprunt.id!)).pipe(map(verifie));
    }

    supprimerEmprunt(id: number) {
        return from(this.db.from("emprunts").delete().eq("id", id)).pipe(map(verifie));
    }

    // Crée les opérations des lignes choisies sur leur compte, non pointées.
    ajouterEmprunts(ids: number[]) {
        return from(this.db.rpc("ajouter_emprunts", {ids})).pipe(map(verifie));
    }

    // Pointe ou dépointe la ligne d'emprunt et son opération sur le compte.
    verifierEmprunt(id: number, verif: boolean) {
        return from(this.db.from("emprunts").update({verif}).eq("id", id)).pipe(map(verifie));
    }

    private pageEmprunts(debut: number): Observable<Emprunt[]> {
        const requete = this.db
            .from("emprunts")
            .select(COLONNES_EMPRUNT)
            .eq("archive", false)
            .order("date", {ascending: false})
            .order("id", {ascending: false})
            .range(debut, debut + 999);
        return from(requete).pipe(map(reponse => this.versEmprunts(verifie(reponse))));
    }

    private versEmprunts(lignes: unknown[] | null): Emprunt[] {
        return ((lignes ?? []) as Emprunt[]).map(emprunt => ({...emprunt, compte_id: String(emprunt.compte_id)}));
    }

    // Le pointage passe par verifierEmprunt, le lien avec le compte par ajouterEmprunts.
    private saisieEmprunt(emprunt: Emprunt) {
        const saisie: Partial<Emprunt> = {...emprunt};
        delete saisie.id;
        delete saisie.verif;
        delete saisie.operation_id;
        return saisie;
    }
}
