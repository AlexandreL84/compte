export class OperationCourante {
    id?: number;
    compte_id: string = "";
    compte_destination_id: string | null = null;
    jour?: number;
    libelle: string = "";
    categorie: string = "";
    debit: number = 0;
    credit: number = 0;
}
