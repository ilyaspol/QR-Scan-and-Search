export interface Report {
    id: string;
    userId: string;
    userEmail: string;
    barcode: string;
    correctPrice: number;
    storeName: string;
    createdAt: Date;
    status: 'pending' | 'reviewed' | 'resolved';
}

export interface CreateReportData {
    barcode: string;
    correctPrice: number;
    storeName: string;
}
