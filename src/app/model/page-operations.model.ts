import {Operation} from "./operation.model";

// Une page d'opérations lue en base, avec le nombre total de lignes correspondant au filtre.
export interface PageOperations {
    operations: Operation[];
    nombre: number;
}
