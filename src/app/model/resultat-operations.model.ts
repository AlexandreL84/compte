import {Operation} from "./operation.model";

export interface ResultatOperations {
    operations: Operation[];
    nombre: number;
    page: number;
    nombrePages: number;
}
