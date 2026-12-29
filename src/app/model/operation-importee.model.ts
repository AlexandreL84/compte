import {Operation} from "./operation.model";

// Colonnes d'une opération ajoutée par import (sans identifiant ni liens de virement ou d'emprunt).
export type OperationImportee = Pick<Operation, "date" | "libelle" | "categorie" | "debit" | "credit" | "verif" | "differe" | "differe_mois_suivant" | "commentaire">;
