// Configurazione di DuelDesk Web.

/**
 * ID client OAuth di Google (progetto Google Cloud "DuelDesk Web", applicazione web).
 * Non è un segreto: Google lo considera pubblico e funziona solo dalle origini autorizzate
 * nel progetto (https://manclord.github.io). Vuoto = pulsante «Accedi con Google» nascosto.
 */
export const GOOGLE_CLIENT_ID = '102304737846-vtuhn7de4n5egtbf3btt1mtjupfdd3e2.apps.googleusercontent.com';

/** Permesso richiesto: sola lettura di Google Drive. */
export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

/** Nome della cartella dell'archivio su Google Drive. */
export const NOME_CARTELLA_DRIVE = 'Yu-Gi-Oh_TCG';
