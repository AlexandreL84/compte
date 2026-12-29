import {OperationCourante} from "./operation-courante.model";
import {Operation} from "./operation.model";

export interface OperationDialogData {
    table: string;
    ajout?: boolean;
    operation?: Operation;
    operationCourante?: OperationCourante;
    // Ajout : valeurs déjà saisies (raccourcis Boulangerie, Leclerc…).
    preremplissage?: Partial<Operation>;
    // Choix du différé : vrai pour le différé du mois suivant.
    moisSuivant?: boolean;
}
