(function () {
  var LANG_KEY = 'lotto_lang';
  var OVERRIDE_KEY = 'lotto_lang_override';

  var DICT = {
    it: {
      // Common / Brand / Wheel
      brandSub: 'Lotto 90 Italia',
      archivioCompleto: 'Archivio Completo',
      archivioCompletoShort: 'Completo',
      archivioWord: 'Archivio',
      ruotaWord: 'Ruota',
      allWheels: 'Tutte',
      navSectionConsult: 'Consultazione',
      navSectionAccount: 'Account',
      navHome: 'Panoramica',
      navFrequenze: 'Frequenze',
      navVerifica: 'Verifica',
      navLegenda: 'Legenda',
      navMatrice: 'Matrice',
      navConfigura: 'Configura Ruota',
      navProfilo: 'Mio profilo',
      navUsers: 'Gestione utenti',
      navUpdate: 'Aggiorna cache',
      navLogin: 'Accedi',
      navLogout: 'Esci',
      navProfileFallback: 'Profilo',
      navOpenMenu: 'Apri menu',
      navCloseMenu: 'Chiudi menu',
      navMainMenu: 'Menu principale',
      pwaInstallApp: 'Installa app',
      pwaInstallShort: 'Installa',
      pwaInstallTitle: 'Installa Lotto 90 Italia come app',
      pwaIosTitle: 'Installa su iPhone / iPad',
      pwaIosStep1: 'Tocca il pulsante Condividi nella barra di Safari.',
      pwaIosStep2: 'Scorri verso il basso e tocca Aggiungi a schermata Home.',
      pwaIosStep3: 'Conferma toccando Aggiungi in alto a destra.',
      pwaIosClose: 'Chiudi',
      pwaOfflineBanner: 'Modalità offline — archivio locale',
      themeGroupLabel: 'Tema interfaccia',
      themeAuto: 'Auto',
      themeLight: 'Chiaro',
      themeDark: 'Scuro',
      langGroupLabel: 'Lingua interfaccia',
      langLabel: 'Lingua',
      sidebarDrawsCount: '1939–2022 · {n} estrazioni',
      footerDisclaimer: 'Lotto 90 Italia · Archivio storico informativo (1939–2022) · Nessuna previsione di gioco.',
      footerLegenda: 'Legenda 1–90',
      topbarRuotaTitle: 'Configura ruota preferita',
      topbarRuotaResetTitle: 'Torna a {nome} (ruota preferita)',

      // Titles (topbar breadcrumb / document title)
      titleHome: 'Home',
      titleArchivio: 'Archivio Completo',
      titleRuota: 'Ruota {nome}',
      titleFrequenze: 'Frequenze {k}',
      titleVerifica: 'Verifica',
      titleLegenda: 'Legenda 1–90',
      titleMatrice: 'Matrice',
      titleConfigura: 'Configura Ruota',
      titleLogin: 'Accedi',
      titleRegister: 'Registrazione',
      titleProfilo: 'Mio profilo',
      titleUsers: 'Gestione utenti',
      titleUsersUpdate: 'Modifica utente',
      titleUpdate: 'Aggiorna cache',

      // Pagination
      pagPage: 'Pagina',
      pagOf: 'di',
      pagRecords: 'record',
      pagPrev: 'Prec.',
      pagNext: 'Succ.',
      pagAria: 'Paginazione',
      pagFirstAria: 'Prima pagina',
      pagLastAria: 'Ultima pagina',

      // Table controls
      tblCtrlAria: 'Controlli colonne tabella',
      tblDensityAria: 'Densità colonne',
      tblCompact: 'Compatta',
      tblFull: 'Tutte',
      tblGroupsAria: 'Gruppi di colonne',
      tblGrpParita: 'Parità',
      tblGrpDist: 'Distanze',
      tblGrpVal: 'Σ cifre',
      tblGrpValShort: 'Σ cifre',
      tblGrpDecine: 'Decine',
      tblGrpUnita: 'Unità',
      tblGrpParitaTitle: 'Mostra/nascondi conteggio PP / PI / IP / II',
      tblGrpDistTitle: 'Mostra/nascondi distanze d1–d5, dP, dI',
      tblGrpValTitle: 'Mostra/nascondi Σ cifre Σ1–Σ5 (c1+c2)',
      tblGrpDecineTitle: 'Mostra/nascondi decine c1 (0–9)',
      tblGrpUnitaTitle: 'Mostra/nascondi unità c2 (0–9)',

      // Draw table
      tblEmptyTitle: 'Nessun risultato trovato per i criteri selezionati.',
      tblEmptySub: 'Prova a ridurre il minimo di numeri estratti o ad inserire altri numeri compresi tra 1 e 90.',
      tblColRuota: 'Ruota',
      tblColData: 'Data',
      tblColNumeri: 'Numeri',
      tblColParita: 'Parità cifre',
      tblColSomme: 'Somme',
      tblColDistanze: 'Distanze |c1−c2|',
      tblColValore: 'Σ cifre (c1+c2)',
      tblColDecine: 'Decine (c1)',
      tblColUnita: 'Unità (c2)',
      tblColFound: 'Trovati',

      // Parity strip
      colorBlu: 'Blu',
      colorVerde: 'Verde',
      colorViola: 'Viola',
      colorRosso: 'Rosso',
      parityLabelPP: 'Pari · Pari',
      parityLabelPI: 'Pari · Dispari',
      parityLabelIP: 'Dispari · Pari',
      parityLabelII: 'Dispari · Dispari',
      parityLegendaLink: 'Legenda 1–90 →',

      // Quick verifica
      qvPlaceholder: 'Verifica es. 9, 11, 27 ({label})',
      qvSubmit: 'Verifica',
      qvSearching: 'Ricerca...',
      qvSaved: 'Salvati',
      qvSavedTitle: 'Vai alle verifiche salvate',

      // Index / Home
      homeTitle: 'Ultime estrazioni',
      homeSubtitlePrefix: 'Archivio storico Lotto 90 · Ruota evidenziata:',
      kpiTotalDraws: 'Estrazioni totali',
      kpiPreferredWheel: 'Ruota preferita',
      kpiWheelDraws: 'Estrazioni {code}',
      kpiLatestDraw: 'Ultima estrazione',
      openArchivioLink: 'Apri Archivio Completo →',

      // Archivio
      archSubtitleAll: 'Tutte le ruote · Evidenziata:',
      archDrawsSuffix: 'estrazioni',
      archOnlyWheel: 'Solo {nome}',
      archQuickHint: "Verifica rapida su tutto l'archivio (11 ruote) o apri le ricerche salvate:",

      // Ruota
      ruotaCode: 'Codice',
      ruotaArchivedDraws: 'estrazioni archiviate',
      ruotaFreqBtn: 'Frequenze',
      ruotaChangeBtn: 'Cambia ruota',

      // Frequenze
      freqHeadingPrefix: 'Frequenze {k} —',
      freqCombo1: 'numero',
      freqComboN: 'numeri',
      freqTab1: '1 numero',
      freqTabN: '{i} num.',
      freqUniquePrefix: 'Combinazioni di {k} {unit} · {total} combinazioni uniche',
      freqSortDesc: 'ordinate per frequenza decrescente',
      freqSortAsc: 'ordinate per frequenza crescente',
      freqSortKey: 'ordinate in ordine crescente ({range})',
      freqAllNote: 'Ruota e ultima estrazione da Archivio Completo (frequenza sommata su 11 ruote)',
      freqColRuotaAll: 'Ruota Tutte',
      freqColRuota: 'Ruota',
      freqColLastDate: 'Ultima data',
      freqColLastDraw: 'Ultima estrazione',
      freqColFreqAll: 'Frequenza totale',
      freqColFreq: 'Frequenza',
      freqCsvTitle: 'Esporta pagina corrente in CSV',
      freqOpenInArchivio: 'Apri in Archivio Completo',

      // Verifica
      verHeadingPrefix: 'Verifica —',
      verSubtitlePrefix: 'Cerca quante volte compaiono i tuoi numeri su',
      verMatchesSuffix: 'estrazioni trovate',
      verMin: 'Minimo',
      verMax: 'Massimo',
      verInputLabel: 'Numeri da verificare (1–90, separati da virgola)',
      verInputPlaceholder: 'Es. 58, 22, 47, 49, 69',
      verSubmit: 'Verifica',
      verSubmitting: 'Verifica...',
      verSave: 'Salva',
      verSaving: 'Salvataggio...',
      verCsvTitle: 'Esporta risultati in CSV (max 10.000 righe)',
      verKpiDelay: 'Ritardo attuale',
      verKpiRows: 'righe',
      verKpiDraws: 'estr.',
      verKpiLastHit: 'Ultima uscita',
      verKpiAvgGap: 'Intervallo medio',
      verKpiMaxDelay: 'Ritardo storico max',
      verSavedTitle: 'Verifiche salvate',
      verSavedDelete: 'Elimina',
      verSavedCount: '{min}–{max} estratti · {count} risultati',
      verSavedSuccess: 'Combinazione salvata nel tuo account.',
      verSavedError: 'Errore nel salvataggio.',
      verDeleteError: "Errore durante l'eliminazione.",
      verHintValidOne: 'numero valido',
      verHintValidMany: 'numeri validi',
      verHintOutOfRange: 'fuori intervallo (1–90)',
      verHintMinAdjust: 'minimo verrà regolato a {n}',
      verHintSwap: 'minimo e massimo verranno invertiti',

      // Filtri avanzati
      afTitle: 'Filtri avanzati',
      afActiveCount: '{n} attivi',
      afApply: 'Applica',
      afClear: 'Azzera',
      afAll: 'Tutti',
      afParityLabel: 'Parità',
      afDistLabel: 'Distanza',
      afValLabel: 'Σ cifre',
      afDecinaLabel: 'Decina',
      afUnitaLabel: 'Unità',
      afCellHint: 'Clicca su una cella della tabella per compilare',

      // Legenda
      legGuideTitle: 'Legenda',
      legGuideSub: 'Guida rapida ai simboli, colori, anelli e sezioni usati in Matrice, Archivio e Verifica.',
      legOpenMatriceStats: 'Statistiche 1–90 in Matrice →',
      legSecParityTitle: 'Colori delle sfere — Classi Parità Cifre',
      legSeeLiveStats: 'Vedi incidenza reale in Matrice →',
      legRuleHtml: 'Regola: ogni cifra viene valutata singolarmente (<strong class="text-slate-900 dark:text-slate-200">P</strong> = pari, <strong class="text-slate-900 dark:text-slate-200">I</strong> = dispari). I numeri da 1 a 9 sono considerati con lo zero davanti (<span class="font-mono">01..09</span>, con <span class="font-mono">0</span> pari).',
      legSecRingsTitle: 'Anelli ed evidenziazioni in Matrice 1–90',
      legSecRingsSub: 'Significato dei bordi attorno alle sfere e dei colori delle celle nelle analisi interattive.',
      legRingNowTitle: 'Ora (gap 0)',
      legRingNowDesc: "Numero uscito nell'ultima estrazione della finestra attiva (o alla data Cutoff).",
      legRingSelTitle: 'Selezionato (Per Verifica)',
      legRingSelDesc: 'Numero aggiunto al carrello di verifica tramite click in modalità «Per Verifica».',
      legRingHitTitle: 'Colpo target (Cutoff)',
      legRingHitDesc: "Numero uscito realmente nell'estrazione successiva al Cutoff quando sveli il confronto.",
      legRingFilterTitle: 'Filtro attivo',
      legRingFilterDesc: 'Numero selezionato in modalità «Filtra» per isolare solo le estrazioni che lo contengono.',
      legCellHotTitle: 'Cella calda (Top 10 / Top 3)',
      legCellHotDesc: 'Numeri o cifre con la frequenza più alta nella finestra selezionata.',
      legCellColdTitle: 'Cella ritardataria',
      legCellColdDesc: 'Numeri o cifre con il gap (assenza) più lungo nella finestra selezionata.',
      legSecColsTitle: 'Simboli delle tabelle e dei filtri avanzati',
      legSecColsSub: 'In Archivio e Verifica puoi cliccare direttamente sulle celle delle colonne per compilare i filtri avanzati.',
      legColN: 'I 5 numeri estratti ordinati in senso crescente (1–90).',
      legColParity: 'Quanti dei 5 numeri appartengono a ciascuna classe di parità cifre.',
      legColSN: 'Somma dei 5 numeri estratti: N1+N2+N3+N4+N5 (intervallo 15–440).',
      legColSC: "Somma totale delle cifre dell'estrazione: Σ1+Σ2+Σ3+Σ4+Σ5 (5–85).",
      legColD: 'Differenza assoluta tra le due cifre di ciascun numero (0–9).',
      legColDP: 'Quante distanze d1–d5 sono pari (PP/II) o dispari (PI/IP). Sempre dP+dI = 5.',
      legColSig: 'Somma delle due cifre di ciascun singolo numero (1–18).',
      legColC1: 'Decina (prima cifra): quanti numeri hanno decina 0–9 (1–9 contati come 01–09).',
      legColC2: 'Unità (seconda cifra): quanti numeri terminano con la cifra 0–9.',
      legExamplesLabel: 'Esempi:',
      legSecMatTitle: 'Sezioni e controlli di Matrice 1–90',
      legSecMatSub: 'Tutte le analisi statistiche reali su PP/PI/IP/II e Distanze |c1−c2| vivono ora in Matrice e si aggiornano per ruota, finestra e Cutoff.',
      legMatHalvesTitle: 'Metà & Parità',
      legMatHalvesDesc: 'Divide i 90 numeri in 4 quadranti (1–45 / 46–90 × Pari / Dispari: 22, 23, 23, 22 numeri) e confronta frequenza e ritardo.',
      legMatVATitle: 'Valore assoluto',
      legMatVADesc: 'Riduzione teosofica ((n−1) % 9) + 1: 9 gruppi perfettamente bilanciati da 10 numeri ciascuno (es. 10 → 1, 29 → 2, 90 → 9).',
      legMatDigTitle: 'Matrice Cifre 0–9',
      legMatDigDesc: 'Asimmetria naturale in 1–90: 0 appare in 9 numeri, 1–8 in 18 numeri e 9 in 10 numeri. Click ciclico: Normale → includi (+) → escludi (×).',
      legMatMargTitle: 'Margini, Ampiezza & Passi |ΔN|',
      legMatMargDesc: 'leftGap (B1−1), rightGap (90−B5), ampiezza (B5−B1), passi adiacenti |nᵢ₊₁ − nᵢ| e percentuale di numeri consecutivi (|ΔN|=1).',
      legMatPatTitle: 'Pattern nello storico',
      legMatPatDesc: 'Distribuzioni reali di parità, metà, colori distinti, classi PP/PI/IP/II per estrazione, somme ΣN, dP/dI e gruppi di distanza d.',
      legMatPLTitle: 'Parità PP/PI/IP/II & Distanze |c1−c2|',
      legMatPLDesc: 'Incidenza reale vs attesa teorica con tutti i 90 numeri cliccabili raggruppati per classe e per distanza d = 0–9.',

      // Matrice (header outside matrice.js)
      matSubtitleInit: 'Analisi statistica descrittiva su estrazioni 5/90 · Nessuna previsione di gioco',

      // Configura Ruota
      cfgTitle: 'Configura ruota preferita',
      cfgSubDefault: "Seleziona una delle 11 ruote reali da evidenziare e aprire automaticamente in Archivio, Frequenze, Verifica e Matrice.",
      cfgAuthWall: 'Accedi per salvare la tua ruota preferita nel tuo account.',
      cfgCardTitle: 'Ruote del Lotto (BA–VE)',
      cfgCountLabel: '11 ruote',
      cfgSaveBtn: 'Salva Ruota',
      cfgSaving: 'Salvataggio in corso...',
      cfgSaved: 'Ruota preferita aggiornata ({code}).',
      cfgPermError: 'Permesso negato da Firestore. Verifica le regole di sicurezza del progetto.',
      cfgErrGeneric: 'Errore durante il salvataggio.',
      cfgLastRebuild: 'Ultimo aggiornamento archivio: {date}',

      // Profilo
      profTitle: 'Mio profilo',
      profSub: 'Gestisci i dati del tuo account, la lingua predefinita, la foto profilo e la password.',
      profAuthWall: 'Accedi per visualizzare e modificare il tuo profilo.',
      profRoleLabel: 'Ruolo: {role} · Ruota: {ruota}',
      profRoleAdmin: 'Amministratore',
      profRoleUser: 'Utente',
      profAvatarLabel: 'Foto profilo',
      profAvatarDefault: 'Predefinita',
      profAvatarLocal: 'Ritratto locale',
      profAvatarGoogle: 'Foto account Google',
      profAvatarSave: 'Salva immagine',
      profAvatarSaved: 'Immagine aggiornata.',
      profInfoTitle: 'Informazioni personali',
      profFirstName: 'Cognome',
      profLastName: 'Nome',
      profInfoSave: 'Salva dati',
      profInfoSaved: 'Profilo salvato.',
      profLangTitle: 'Lingua predefinita',
      profLangDesc: "Scegli la lingua di avvio dell'applicazione sul tuo account. Puoi comunque cambiarla al volo dal menu laterale.",
      profLangIt: 'Italiano',
      profLangRo: 'Română',
      profLangSave: 'Salva lingua',
      profLangSaving: 'Salvataggio...',
      profLangSaved: 'Lingua predefinita salvata ({lang}).',
      profLangSavedLocalOnly: 'Lingua applicata localmente ({lang}). Per salvarla anche su Firestore pubblica le regole aggiornate.',
      profPwTitle: 'Cambia password',
      profPwOld: 'Vecchia password',
      profPwNew: 'Nuova password',
      profPwSave: 'Aggiorna password',
      profPwSaved: 'Password aggiornata con successo.',

      // Login
      loginTitle: 'Accedi',
      loginSub: 'Accedi per salvare la tua ruota preferita e le tue verifiche nel database.',
      loginGoogle: 'Continua con Google',
      loginOrEmail: 'oppure con email',
      loginEmail: 'Email',
      loginPassword: 'Password',
      loginSubmit: 'Accedi',
      loginNoAccount: 'Non hai un account?',
      loginRegisterLink: 'Registrati',

      // Register
      regTitle: 'Crea un account',
      regSub: 'Registrati per sincronizzare la tua ruota preferita e le verifiche salvate.',
      regGoogle: 'Registrati con Google',
      regOrEmail: 'oppure con email',
      regFirstName: 'Cognome',
      regLastName: 'Nome',
      regEmail: 'Email',
      regPassword: 'Password (minimo 6 caratteri)',
      regSubmit: 'Registrati',
      regHaveAccount: 'Hai già un account?',
      regLoginLink: 'Accedi',

      // Users (Admin)
      usersTitle: 'Gestione utenti',
      usersSub: 'Pannello amministratore · Account registrati nel database Firestore.',
      usersDenied: 'Questa sezione è riservata agli amministratori.',
      usersColDisplay: 'Nome visualizzato',
      usersColRuota: 'Ruota',
      usersColRole: 'Ruolo',
      usersColActions: 'Azioni',
      usersEdit: 'Modifica',
      usersDelete: 'Elimina',
      usersConfirm: 'Conferma?',
      usersEmpty: 'Nessun utente trovato.',
      usersLoadErr: 'Impossibile caricare gli utenti.',
      usersPermErr: 'Permesso negato da Firestore durante il caricamento degli utenti.',
      usersRoleAdmin: 'Admin',
      usersRoleUser: 'Utente',

      // Users Update (Admin)
      uEditBack: 'Torna a Gestione utenti',
      uEditTitle: 'Modifica utente',
      uEditDenied: 'Accesso riservato agli amministratori.',
      uEditRuota: 'Ruota preferita',
      uEditRole: 'Ruolo',
      uEditCancel: 'Annulla',
      uEditSave: 'Salva',
      uEditNotFound: 'Utente non trovato.',
      uEditSaved: 'Utente aggiornato.',

      // Update (Admin)
      updTitle: 'Aggiorna cache frequenze',
      updSub: "Rigenera in background il cache binario su disco per tutte le 11 ruote e l'Archivio Completo (combinazioni da 1 a 5 numeri).",
      updBtn: 'Rigenera tutto',
      updRunning: 'In corso...',
      updStarting: 'Avvio...',
      updDenied: 'Solo gli amministratori possono eseguire la rigenerazione delle tabelle.',
      updStatusIdle: 'Premi "Rigenera tutto" per ricalcolare in modo asincrono tutte le combinazioni (1–5) senza bloccare il server.',
      updWait: 'In attesa...',
      updDone: 'Completato: {wheels} ruote + Archivio Completo ({total} estrazioni).',
      updImportTitle: 'Importa nuove estrazioni',
      updImportSub: 'Incolla righe CSV (YYYY-MM-DD,RUOTA,n1,n2,n3,n4,n5) oppure un array JSON. I duplicati (data + ruota) vengono saltati automaticamente.',
      updCurrentArchive: 'Archivio attuale:',
      updUntil: 'fino al',
      updValidate: 'Verifica formato',
      updImportSubmit: 'Importa estrazioni',
      updValidWheels: 'Ruote valide: BA, CA, FI, GE, MI, NA, RN, PA, RM, TO, VE',

      // Auth & validation errors
      errAuthNotAllowed: 'Provider Email/Password non ancora attivato nella console Firebase. Usa "Continua con Google" oppure attivalo in Firebase Console > Authentication > Sign-in method.',
      errAuthEmailInUse: 'Questa email è già registrata.',
      errAuthInvalidCred: 'Email o password non corretti.',
      errAuthWeakPw: 'La password deve avere almeno 6 caratteri.',
      errAuthInvalidEmail: 'Indirizzo email non valido.',
      errAuthPopupClosed: 'Finestra di accesso chiusa prima del completamento.',
      errAuthGeneric: 'Errore di autenticazione.',
      errFillFields: 'Compila tutti i campi richiesti.',
      errLoginRequired: 'Devi accedere per salvare la ruota.',
      errNotAuth: 'Non autenticato.',
      errNameRequired: 'Il nome è obbligatorio.',
      errGooglePw: 'Questo account utilizza Google Sign-In. Gestisci la password dal tuo account Google.',
      errLoginSaveCheck: 'Accedi per salvare la verifica.',
      errMinOneNum: 'Inserisci almeno un numero tra 1 e 90.',
      errAdminOnly: 'Accesso riservato agli amministratori.',

      // Offline states
      offLoading: 'Caricamento archivio offline...',
      offLoadingSub: 'Archivio storico memorizzato sul dispositivo',
      offNotCached: 'Archivio offline non ancora memorizzato',
      offNotCachedSub: "Collegati una volta a Internet per scaricare l'archivio locale sul dispositivo.",
      offRetry: 'Riprova',
      offConfigSub: 'Modalità offline: la ruota scelta viene salvata localmente sul dispositivo.',
      offConfigSaved: 'Ruota salvata offline ({nome}).',
    },

    ro: {
      // Common / Brand / Wheel
      brandSub: 'Lotto 90 Italia',
      archivioCompleto: 'Arhiva Completă',
      archivioCompletoShort: 'Completă',
      archivioWord: 'Arhiva',
      ruotaWord: 'Roata',
      allWheels: 'Toate',
      navSectionConsult: 'Consultare',
      navSectionAccount: 'Cont',
      navHome: 'Prezentare',
      navFrequenze: 'Frecvențe',
      navVerifica: 'Verificare',
      navLegenda: 'Legendă',
      navMatrice: 'Matrice',
      navConfigura: 'Configurează Roata',
      navProfilo: 'Profilul meu',
      navUsers: 'Gestiune utilizatori',
      navUpdate: 'Actualizează cache',
      navLogin: 'Autentificare',
      navLogout: 'Deconectare',
      navProfileFallback: 'Profil',
      navOpenMenu: 'Deschide meniul',
      navCloseMenu: 'Închide meniul',
      navMainMenu: 'Meniu principal',
      pwaInstallApp: 'Instalează aplicația',
      pwaInstallShort: 'Instalează',
      pwaInstallTitle: 'Instalează Lotto 90 Italia ca aplicație',
      pwaIosTitle: 'Instalează pe iPhone / iPad',
      pwaIosStep1: 'Apasă butonul Share (Partajare) din bara Safari.',
      pwaIosStep2: 'Derulează în jos și apasă Add to Home Screen.',
      pwaIosStep3: 'Confirmă apăsând Add (Adaugă) în dreapta sus.',
      pwaIosClose: 'Închide',
      pwaOfflineBanner: 'Mod offline — arhivă locală',
      themeGroupLabel: 'Temă interfață',
      themeAuto: 'Auto',
      themeLight: 'Luminos',
      themeDark: 'Întunecat',
      langGroupLabel: 'Limbă interfață',
      langLabel: 'Limbă',
      sidebarDrawsCount: '1939–2022 · {n} extrageri',
      footerDisclaimer: 'Lotto 90 Italia · Arhivă istorică informativă (1939–2022) · Fără predicții de joc.',
      footerLegenda: 'Legendă 1–90',
      topbarRuotaTitle: 'Configurează roata preferată',
      topbarRuotaResetTitle: 'Revino la {nome} (roata preferată)',

      // Titles
      titleHome: 'Prezentare',
      titleArchivio: 'Arhiva Completă',
      titleRuota: 'Roata {nome}',
      titleFrequenze: 'Frecvențe {k}',
      titleVerifica: 'Verificare',
      titleLegenda: 'Legendă 1–90',
      titleMatrice: 'Matrice',
      titleConfigura: 'Configurează Roata',
      titleLogin: 'Autentificare',
      titleRegister: 'Înregistrare',
      titleProfilo: 'Profilul meu',
      titleUsers: 'Gestiune utilizatori',
      titleUsersUpdate: 'Editare utilizator',
      titleUpdate: 'Actualizează cache',

      // Pagination
      pagPage: 'Pagina',
      pagOf: 'din',
      pagRecords: 'înregistrări',
      pagPrev: 'Înapoi',
      pagNext: 'Înainte',
      pagAria: 'Paginare',
      pagFirstAria: 'Prima pagină',
      pagLastAria: 'Ultima pagină',

      // Table controls
      tblCtrlAria: 'Controale coloane tabel',
      tblDensityAria: 'Densitate coloane',
      tblCompact: 'Compact',
      tblFull: 'Toate',
      tblGroupsAria: 'Grupuri de coloane',
      tblGrpParita: 'Paritate',
      tblGrpDist: 'Distanțe',
      tblGrpVal: 'Σ cifre',
      tblGrpValShort: 'Σ cifre',
      tblGrpDecine: 'Zeci',
      tblGrpUnita: 'Unități',
      tblGrpParitaTitle: 'Arată/ascunde numărul de valori PP / PI / IP / II',
      tblGrpDistTitle: 'Arată/ascunde distanțele d1–d5, dP, dI',
      tblGrpValTitle: 'Arată/ascunde Σ cifre Σ1–Σ5 (c1+c2)',
      tblGrpDecineTitle: 'Arată/ascunde zecile c1 (0–9)',
      tblGrpUnitaTitle: 'Arată/ascunde unitățile c2 (0–9)',

      // Draw table
      tblEmptyTitle: 'Nu s-au găsit rezultate pentru criteriile selectate.',
      tblEmptySub: 'Încearcă să reduci numărul minim de potriviri sau să introduci alte numere între 1 și 90.',
      tblColRuota: 'Roata',
      tblColData: 'Data',
      tblColNumeri: 'Numere',
      tblColParita: 'Paritate cifre',
      tblColSomme: 'Sume',
      tblColDistanze: 'Distanțe |c1−c2|',
      tblColValore: 'Σ cifre (c1+c2)',
      tblColDecine: 'Zeci (c1)',
      tblColUnita: 'Unități (c2)',
      tblColFound: 'Găsite',

      // Parity strip
      colorBlu: 'Albastru',
      colorVerde: 'Verde',
      colorViola: 'Violet',
      colorRosso: 'Roșu',
      parityLabelPP: 'Par · Par',
      parityLabelPI: 'Par · Impar',
      parityLabelIP: 'Impar · Par',
      parityLabelII: 'Impar · Impar',
      parityLegendaLink: 'Legendă 1–90 →',

      // Quick verifica
      qvPlaceholder: 'Verifică ex. 9, 11, 27 ({label})',
      qvSubmit: 'Verifică',
      qvSearching: 'Se caută...',
      qvSaved: 'Salvate',
      qvSavedTitle: 'Mergi la verificările salvate',

      // Index / Home
      homeTitle: 'Ultimele extrageri',
      homeSubtitlePrefix: 'Arhivă istorică Lotto 90 · Roata evidențiată:',
      kpiTotalDraws: 'Total extrageri',
      kpiPreferredWheel: 'Roata preferată',
      kpiWheelDraws: 'Extrageri {code}',
      kpiLatestDraw: 'Ultima extragere',
      openArchivioLink: 'Deschide Arhiva Completă →',

      // Archivio
      archSubtitleAll: 'Toate roțile · Evidențiată:',
      archDrawsSuffix: 'extrageri',
      archOnlyWheel: 'Doar {nome}',
      archQuickHint: 'Verificare rapidă în întreaga arhivă (11 roți) sau deschide căutările salvate:',

      // Ruota
      ruotaCode: 'Cod',
      ruotaArchivedDraws: 'extrageri arhivate',
      ruotaFreqBtn: 'Frecvențe',
      ruotaChangeBtn: 'Schimbă roata',

      // Frequenze
      freqHeadingPrefix: 'Frecvențe {k} —',
      freqCombo1: 'număr',
      freqComboN: 'numere',
      freqTab1: '1 număr',
      freqTabN: '{i} num.',
      freqUniquePrefix: 'Combinații de {k} {unit} · {total} combinații unice',
      freqSortDesc: 'ordonate descrescător după frecvență',
      freqSortAsc: 'ordonate crescător după frecvență',
      freqSortKey: 'ordonate crescător ({range})',
      freqAllNote: 'Roata și ultima extragere din Arhiva Completă (frecvență însumată pe 11 roți)',
      freqColRuotaAll: 'Roata (Toate)',
      freqColRuota: 'Roata',
      freqColLastDate: 'Ultima dată',
      freqColLastDraw: 'Ultima extragere',
      freqColFreqAll: 'Frecvență totală',
      freqColFreq: 'Frecvență',
      freqCsvTitle: 'Exportă pagina curentă în CSV',
      freqOpenInArchivio: 'Deschide în Arhiva Completă',

      // Verifica
      verHeadingPrefix: 'Verificare —',
      verSubtitlePrefix: 'Caută de câte ori apar numerele tale pe',
      verMatchesSuffix: 'extrageri găsite',
      verMin: 'Minim',
      verMax: 'Maxim',
      verInputLabel: 'Numere de verificat (1–90, separate prin virgulă)',
      verInputPlaceholder: 'Ex. 58, 22, 47, 49, 69',
      verSubmit: 'Verifică',
      verSubmitting: 'Se verifică...',
      verSave: 'Salvează',
      verSaving: 'Se salvează...',
      verCsvTitle: 'Exportă rezultatele în CSV (max 10.000 rânduri)',
      verKpiDelay: 'Întârziere actuală',
      verKpiRows: 'rânduri',
      verKpiDraws: 'extr.',
      verKpiLastHit: 'Ultima apariție',
      verKpiAvgGap: 'Interval mediu',
      verKpiMaxDelay: 'Întârziere istorică max',
      verSavedTitle: 'Verificări salvate',
      verSavedDelete: 'Șterge',
      verSavedCount: '{min}–{max} extrase · {count} rezultate',
      verSavedSuccess: 'Combinația a fost salvată în contul tău.',
      verSavedError: 'Eroare la salvare.',
      verDeleteError: 'Eroare la ștergere.',
      verHintValidOne: 'număr valid',
      verHintValidMany: 'numere valide',
      verHintOutOfRange: 'în afara intervalului (1–90)',
      verHintMinAdjust: 'minimul va fi ajustat la {n}',
      verHintSwap: 'minimul și maximul vor fi inversate',

      // Filtre avansate
      afTitle: 'Filtre avansate',
      afActiveCount: '{n} active',
      afApply: 'Aplică',
      afClear: 'Resetează',
      afAll: 'Toate',
      afParityLabel: 'Paritate',
      afDistLabel: 'Distanță',
      afValLabel: 'Σ cifre',
      afDecinaLabel: 'Zece',
      afUnitaLabel: 'Unitate',
      afCellHint: 'Click pe o celulă din tabel pentru completare',

      // Legenda
      legGuideTitle: 'Legendă',
      legGuideSub: 'Ghid rapid pentru simbolurile, culorile, inelele și secțiunile din Matrice, Arhivă și Verificare.',
      legOpenMatriceStats: 'Statistici 1–90 în Matrice →',
      legSecParityTitle: 'Culorile bilelor — Clase Paritate Cifre',
      legSeeLiveStats: 'Vezi incidența reală în Matrice →',
      legRuleHtml: 'Regulă: fiecare cifră este evaluată separat (<strong class="text-slate-900 dark:text-slate-200">P</strong> = par, <strong class="text-slate-900 dark:text-slate-200">I</strong> = impar). Numerele de la 1 la 9 sunt considerate cu zero în față (<span class="font-mono">01..09</span>, cu <span class="font-mono">0</span> par).',
      legSecRingsTitle: 'Inele și evidențieri în Matrice 1–90',
      legSecRingsSub: 'Ce înseamnă contururile din jurul bilelor și culorile celulelor în analizele interactive.',
      legRingNowTitle: 'Acum (gap 0)',
      legRingNowDesc: 'Număr ieșit în ultima extragere a ferestrei active (sau la data Cutoff).',
      legRingSelTitle: 'Selectat (Pt. Verificare)',
      legRingSelDesc: 'Număr adăugat în selecția de verificare prin click în modul „Pt. Verificare”.',
      legRingHitTitle: 'Lovitură țintă (Cutoff)',
      legRingHitDesc: 'Număr ieșit real în extragerea de după Cutoff când afișezi comparația.',
      legRingFilterTitle: 'Filtru activ',
      legRingFilterDesc: 'Număr selectat în modul „Filtrează” pentru a izola doar extragerile care îl conțin.',
      legCellHotTitle: 'Celulă fierbinte (Top 10 / Top 3)',
      legCellHotDesc: 'Numere sau cifre cu cea mai mare frecvență în fereastra selectată.',
      legCellColdTitle: 'Celulă absentă (întârziere)',
      legCellColdDesc: 'Numere sau cifre cu cel mai mare gap (absență) în fereastra selectată.',
      legSecColsTitle: 'Simbolurile tabelelor și filtrelor avansate',
      legSecColsSub: 'În Arhivă și Verificare poți da click direct pe celulele coloanelor pentru a completa filtrele avansate.',
      legColN: 'Cele 5 numere extrase ordonate crescător (1–90).',
      legColParity: 'Câte dintre cele 5 numere aparțin fiecărei clase de paritate a cifrelor.',
      legColSN: 'Suma celor 5 numere extrase: N1+N2+N3+N4+N5 (interval 15–440).',
      legColSC: 'Suma totală a cifrelor extragerii: Σ1+Σ2+Σ3+Σ4+Σ5 (5–85).',
      legColD: 'Diferența absolută dintre cele două cifre ale fiecărui număr (0–9).',
      legColDP: 'Câte distanțe d1–d5 sunt pare (PP/II) sau impare (PI/IP). Mereu dP+dI = 5.',
      legColSig: 'Suma celor două cifre ale fiecărui număr individual (1–18).',
      legColC1: 'Zecea (prima cifră): câte numere au zecea 0–9 (1–9 numărate ca 01–09).',
      legColC2: 'Unitatea (a doua cifră): câte numere se termină cu cifra 0–9.',
      legExamplesLabel: 'Exemple:',
      legSecMatTitle: 'Secțiuni și controale în Matrice 1–90',
      legSecMatSub: 'Toate statisticile reale pentru PP/PI/IP/II și Distanțe |c1−c2| sunt acum în Matrice și se recalculează după roată, fereastră și Cutoff.',
      legMatHalvesTitle: 'Jumătăți & Paritate',
      legMatHalvesDesc: 'Împarte cele 90 de numere în 4 cadrane (1–45 / 46–90 × Pare / Impare: 22, 23, 23, 22 numere) și compară frecvența și absența.',
      legMatVATitle: 'Valoare absolută',
      legMatVADesc: 'Reducere teosofică ((n−1) % 9) + 1: 9 grupe perfect echilibrate a câte 10 numere fiecare (ex. 10 → 1, 29 → 2, 90 → 9).',
      legMatDigTitle: 'Matrice Cifre 0–9',
      legMatDigDesc: 'Asimetrie naturală în 1–90: 0 apare în 9 numere, 1–8 în 18 numere și 9 în 10 numere. Click ciclic: Normal → include (+) → exclude (×).',
      legMatMargTitle: 'Margini, Anvergură & Pași |ΔN|',
      legMatMargDesc: 'leftGap (B1−1), rightGap (90−B5), anvergură (B5−B1), pași adiacenți |nᵢ₊₁ − nᵢ| și procentul de numere consecutive (|ΔN|=1).',
      legMatPatTitle: 'Tipare în istoric',
      legMatPatDesc: 'Distribuții reale de paritate, jumătăți, culori distincte, clase PP/PI/IP/II pe extragere, sume ΣN, dP/dI și grupe de distanță d.',
      legMatPLTitle: 'Paritate PP/PI/IP/II & Distanțe |c1−c2|',
      legMatPLDesc: 'Incidență reală vs așteptare teoretică cu toate cele 90 de numere interactive grupate pe clase și distanțe d = 0–9.',

      // Matrice
      matSubtitleInit: 'Analiză statistică descriptivă pe extrageri 5/90 · Fără predicții de joc',

      // Configura Ruota
      cfgTitle: 'Configurează roata preferată',
      cfgSubDefault: 'Selectează una dintre cele 11 roți reale pentru evidențiere și deschidere automată în Arhivă, Frecvențe, Verificare și Matrice.',
      cfgAuthWall: 'Autentifică-te pentru a salva roata preferată în cont.',
      cfgCardTitle: 'Roțile Lotto (BA–VE)',
      cfgCountLabel: '11 roți',
      cfgSaveBtn: 'Salvează Roata',
      cfgSaving: 'Se salvează...',
      cfgSaved: 'Roata preferată a fost actualizată ({code}).',
      cfgPermError: 'Permisiune refuzată de Firestore. Verifică regulile de securitate ale proiectului.',
      cfgErrGeneric: 'Eroare la salvare.',
      cfgLastRebuild: 'Ultima actualizare arhivă: {date}',

      // Profilo
      profTitle: 'Profilul meu',
      profSub: 'Gestionează datele contului, limba implicită, fotografia de profil și parola.',
      profAuthWall: 'Autentifică-te pentru a vizualiza și modifica profilul.',
      profRoleLabel: 'Rol: {role} · Roata: {ruota}',
      profRoleAdmin: 'Administrator',
      profRoleUser: 'Utilizator',
      profAvatarLabel: 'Fotografie de profil',
      profAvatarDefault: 'Implicită',
      profAvatarLocal: 'Portret local',
      profAvatarGoogle: 'Fotografie cont Google',
      profAvatarSave: 'Salvează imaginea',
      profAvatarSaved: 'Imagine actualizată.',
      profInfoTitle: 'Informații personale',
      profFirstName: 'Nume',
      profLastName: 'Prenume',
      profInfoSave: 'Salvează datele',
      profInfoSaved: 'Profil salvat.',
      profLangTitle: 'Limba implicită',
      profLangDesc: 'Alege limba în care pornește aplicația pentru contul tău. O poți schimba oricând rapid din meniul lateral.',
      profLangIt: 'Italiano',
      profLangRo: 'Română',
      profLangSave: 'Salvează limba',
      profLangSaving: 'Se salvează...',
      profLangSaved: 'Limba implicită a fost salvată ({lang}).',
      profLangSavedLocalOnly: 'Limba a fost aplicată local ({lang}). Pentru salvare în Firestore publică regulile actualizate.',
      profPwTitle: 'Schimbă parola',
      profPwOld: 'Parola veche',
      profPwNew: 'Parola nouă',
      profPwSave: 'Actualizează parola',
      profPwSaved: 'Parola a fost actualizată cu succes.',

      // Login
      loginTitle: 'Autentificare',
      loginSub: 'Autentifică-te pentru a salva roata preferată și verificările în baza de date.',
      loginGoogle: 'Continuă cu Google',
      loginOrEmail: 'sau cu email',
      loginEmail: 'Email',
      loginPassword: 'Parolă',
      loginSubmit: 'Autentificare',
      loginNoAccount: 'Nu ai un cont?',
      loginRegisterLink: 'Înregistrează-te',

      // Register
      regTitle: 'Creează un cont',
      regSub: 'Înregistrează-te pentru a sincroniza roata preferată și verificările salvate.',
      regGoogle: 'Înregistrează-te cu Google',
      regOrEmail: 'sau cu email',
      regFirstName: 'Nume',
      regLastName: 'Prenume',
      regEmail: 'Email',
      regPassword: 'Parolă (minim 6 caractere)',
      regSubmit: 'Înregistrează-te',
      regHaveAccount: 'Ai deja un cont?',
      regLoginLink: 'Autentificare',

      // Users (Admin)
      usersTitle: 'Gestiune utilizatori',
      usersSub: 'Panou administrator · Conturi înregistrate în baza de date Firestore.',
      usersDenied: 'Această secțiune este rezervată administratorilor.',
      usersColDisplay: 'Nume afișat',
      usersColRuota: 'Roata',
      usersColRole: 'Rol',
      usersColActions: 'Acțiuni',
      usersEdit: 'Modifică',
      usersDelete: 'Șterge',
      usersConfirm: 'Confirmi?',
      usersEmpty: 'Niciun utilizator găsit.',
      usersLoadErr: 'Nu s-au putut încărca utilizatorii.',
      usersPermErr: 'Permisiune refuzată de Firestore la încărcarea utilizatorilor.',
      usersRoleAdmin: 'Admin',
      usersRoleUser: 'Utilizator',

      // Users Update (Admin)
      uEditBack: 'Înapoi la Gestiune utilizatori',
      uEditTitle: 'Modifică utilizator',
      uEditDenied: 'Acces rezervat administratorilor.',
      uEditRuota: 'Roata preferată',
      uEditRole: 'Rol',
      uEditCancel: 'Anulează',
      uEditSave: 'Salvează',
      uEditNotFound: 'Utilizator negăsit.',
      uEditSaved: 'Utilizator actualizat.',

      // Update (Admin)
      updTitle: 'Actualizează cache frecvențe',
      updSub: 'Regenerează în fundal cache-ul binar de pe disc pentru toate cele 11 roți și Arhiva Completă (combinații de 1–5 numere).',
      updBtn: 'Regenerează tot',
      updRunning: 'În curs...',
      updStarting: 'Pornire...',
      updDenied: 'Doar administratorii pot executa regenerarea tabelelor.',
      updStatusIdle: 'Apasă „Regenerează tot” pentru a recalcula asincron toate combinațiile (1–5) fără a bloca serverul.',
      updWait: 'În așteptare...',
      updDone: 'Finalizat: {wheels} roți + Arhiva Completă ({total} extrageri).',
      updImportTitle: 'Importă extrageri noi',
      updImportSub: 'Lipește rânduri CSV (YYYY-MM-DD,RUOTA,n1,n2,n3,n4,n5) sau un array JSON. Duplicatele (data + roata) sunt sărite automat.',
      updCurrentArchive: 'Arhivă curentă:',
      updUntil: 'până la',
      updValidate: 'Verifică formatul',
      updImportSubmit: 'Importă extrageri',
      updValidWheels: 'Roți valide: BA, CA, FI, GE, MI, NA, RN, PA, RM, TO, VE',

      // Auth & validation errors
      errAuthNotAllowed: 'Autentificarea cu Email/Parolă nu este încă activată în consola Firebase. Folosește „Continuă cu Google”.',
      errAuthEmailInUse: 'Această adresă de email este deja înregistrată.',
      errAuthInvalidCred: 'Email sau parolă incorecte.',
      errAuthWeakPw: 'Parola trebuie să aibă cel puțin 6 caractere.',
      errAuthInvalidEmail: 'Adresă de email invalidă.',
      errAuthPopupClosed: 'Fereastra de autentificare a fost închisă înainte de finalizare.',
      errAuthGeneric: 'Eroare de autentificare.',
      errFillFields: 'Completează toate câmpurile obligatorii.',
      errLoginRequired: 'Trebuie să te autentifici pentru a salva roata.',
      errNotAuth: 'Nu ești autentificat.',
      errNameRequired: 'Numele este obligatoriu.',
      errGooglePw: 'Acest cont folosește autentificarea cu Google. Gestionează parola din contul tău Google.',
      errLoginSaveCheck: 'Autentifică-te pentru a salva verificarea.',
      errMinOneNum: 'Introdu cel puțin un număr între 1 și 90.',
      errAdminOnly: 'Acces rezervat administratorilor.',

      // Offline states
      offLoading: 'Se încarcă arhiva offline...',
      offLoadingSub: 'Arhivă istorică salvată pe dispozitiv',
      offNotCached: 'Arhiva offline nu este încă descărcată',
      offNotCachedSub: 'Conectează-te o dată la internet pentru a descărca arhiva locală pe dispozitiv.',
      offRetry: 'Reîncearcă',
      offConfigSub: 'Mod offline: roata aleasă este salvată local pe dispozitiv.',
      offConfigSaved: 'Roata a fost salvată offline ({nome}).',
    },
  };

  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function setLangCookie(lang) {
    var base = LANG_KEY + '=' + encodeURIComponent(lang) + '; path=/; max-age=' + (60 * 60 * 24 * 365);
    document.cookie = location.protocol === 'https:' ? base + '; SameSite=None; Secure' : base + '; SameSite=Lax';
  }

  function detectLang() {
    try {
      var ls = localStorage.getItem(LANG_KEY);
      if (ls === 'it' || ls === 'ro') return ls;
    } catch (e) {}
    var ck = getCookie(LANG_KEY);
    if (ck === 'it' || ck === 'ro') return ck;
    return document.documentElement.lang === 'ro' ? 'ro' : 'it';
  }

  var currentLang = detectLang();

  function format(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (_, k) {
      return vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : '';
    });
  }

  function t(key, vars) {
    var d = DICT[currentLang] || DICT.it;
    var val = d[key] !== undefined ? d[key] : (DICT.it[key] !== undefined ? DICT.it[key] : key);
    return format(val, vars);
  }

  function parseVars(raw) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function updateToggleButtons() {
    var btns = document.querySelectorAll('.lang-btn[data-lang-set]');
    for (var i = 0; i < btns.length; i++) {
      var act = btns[i].getAttribute('data-lang-set') === currentLang;
      btns[i].setAttribute('aria-pressed', act ? 'true' : 'false');
      btns[i].classList.toggle('bg-white', act);
      btns[i].classList.toggle('dark:bg-slate-700', act);
      btns[i].classList.toggle('text-slate-900', act);
      btns[i].classList.toggle('dark:text-white', act);
      btns[i].classList.toggle('shadow-sm', act);
      btns[i].classList.toggle('text-slate-600', !act);
      btns[i].classList.toggle('dark:text-slate-400', !act);
    }
  }

  function translateTitleAndBreadcrumb() {
    var cleanPath = (window.location.pathname || '/').replace(/\.php$/i, '') || '/';
    var ruotaNome = document.body?.dataset?.ssrRuotaNome || 'Bari';
    var nextTitle = '';
    if (cleanPath === '/' || cleanPath === '/index') nextTitle = t('titleHome');
    else if (cleanPath === '/archivio') {
      var qRuota = new URLSearchParams(window.location.search || '').get('ruota');
      if (qRuota && qRuota.toUpperCase() === 'ALL') {
        nextTitle = t('titleArchivio');
      } else {
        var crumbEl = document.getElementById('topbar-page-title');
        var archNome = ruotaNome;
        var h1NameEl = document.querySelector('main h1 span.text-red-700, main h1 span.dark\\:text-red-400');
        if (h1NameEl && h1NameEl.textContent && h1NameEl.getAttribute('data-i18n') !== 'archivioCompletoShort') {
          archNome = h1NameEl.textContent.trim();
        } else if (crumbEl && crumbEl.textContent.indexOf('—') !== -1) {
          archNome = crumbEl.textContent.split('—').slice(1).join('—').trim() || ruotaNome;
        }
        nextTitle = t('archivioWord') + ' — ' + archNome;
      }
    }
    else if (cleanPath === '/ruota') nextTitle = t('titleRuota', { nome: ruotaNome });
    else if (/^\/frequenze([1-5])$/.test(cleanPath)) nextTitle = t('titleFrequenze', { k: cleanPath.slice(-1) });
    else if (cleanPath === '/verifica') nextTitle = t('titleVerifica');
    else if (cleanPath === '/legenda') nextTitle = t('titleLegenda');
    else if (cleanPath === '/matrice') nextTitle = t('titleMatrice');
    else if (cleanPath === '/configura') nextTitle = t('titleConfigura');
    else if (cleanPath === '/login') nextTitle = t('titleLogin');
    else if (cleanPath === '/register') nextTitle = t('titleRegister');
    else if (cleanPath === '/profilo') nextTitle = t('titleProfilo');
    else if (cleanPath === '/users') nextTitle = t('titleUsers');
    else if (cleanPath === '/users_update') nextTitle = t('titleUsersUpdate');
    else if (cleanPath === '/update') nextTitle = t('titleUpdate');

    if (nextTitle) {
      var crumb = document.getElementById('topbar-page-title');
      if (crumb) crumb.textContent = nextTitle;
      document.title = 'Lotto 90 Italia — ' + nextTitle;
    }
  }

  function apply(root) {
    var scope = root || document;

    var textNodes = scope.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i++) {
      var el = textNodes[i];
      // Skip matrice-scoped keys inside #matrice-sticky-bar / #matrice-root if they aren't in global DICT
      var key = el.getAttribute('data-i18n');
      if (!key) continue;
      if (DICT.it[key] === undefined && DICT.ro[key] === undefined) continue;
      el.textContent = t(key, parseVars(el.getAttribute('data-i18n-vars')));
    }

    var htmlNodes = scope.querySelectorAll('[data-i18n-html]');
    for (var h = 0; h < htmlNodes.length; h++) {
      var hel = htmlNodes[h];
      var hkey = hel.getAttribute('data-i18n-html');
      if (!hkey || (DICT.it[hkey] === undefined && DICT.ro[hkey] === undefined)) continue;
      hel.innerHTML = t(hkey, parseVars(hel.getAttribute('data-i18n-vars')));
    }

    var phNodes = scope.querySelectorAll('[data-i18n-placeholder]');
    for (var p = 0; p < phNodes.length; p++) {
      var pel = phNodes[p];
      var pkey = pel.getAttribute('data-i18n-placeholder');
      if (!pkey || (DICT.it[pkey] === undefined && DICT.ro[pkey] === undefined)) continue;
      pel.setAttribute('placeholder', t(pkey, parseVars(pel.getAttribute('data-i18n-vars'))));
    }

    var titleNodes = scope.querySelectorAll('[data-i18n-title]');
    for (var ti = 0; ti < titleNodes.length; ti++) {
      var tel = titleNodes[ti];
      var tkey = tel.getAttribute('data-i18n-title');
      if (!tkey || (DICT.it[tkey] === undefined && DICT.ro[tkey] === undefined)) continue;
      tel.setAttribute('title', t(tkey, parseVars(tel.getAttribute('data-i18n-vars'))));
    }

    var ariaNodes = scope.querySelectorAll('[data-i18n-aria-label]');
    for (var a = 0; a < ariaNodes.length; a++) {
      var ael = ariaNodes[a];
      var akey = ael.getAttribute('data-i18n-aria-label');
      if (!akey || (DICT.it[akey] === undefined && DICT.ro[akey] === undefined)) continue;
      ael.setAttribute('aria-label', t(akey, parseVars(ael.getAttribute('data-i18n-vars'))));
    }

    if (scope === document) {
      document.documentElement.lang = currentLang;
      document.documentElement.dataset.lang = currentLang;
      updateToggleButtons();
      translateTitleAndBreadcrumb();
    }
  }

  function setLang(lang, options) {
    var next = lang === 'ro' ? 'ro' : 'it';
    var opts = options || {};
    currentLang = next;
    try {
      localStorage.setItem(LANG_KEY, next);
      if (opts.isManualOverride) {
        sessionStorage.setItem(OVERRIDE_KEY, '1');
      } else if (opts.clearOverride) {
        sessionStorage.removeItem(OVERRIDE_KEY);
      }
    } catch (e) {}
    setLangCookie(next);
    document.documentElement.lang = next;
    document.documentElement.dataset.lang = next;
    apply(document);
    try {
      window.dispatchEvent(new CustomEvent('lotto:langchange', { detail: { lang: next } }));
    } catch (e) {}
  }

  function hasSessionOverride() {
    try {
      return sessionStorage.getItem(OVERRIDE_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function bindGlobalLangButtons() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.lang-btn[data-lang-set]') : null;
      if (!btn) return;
      var next = btn.getAttribute('data-lang-set');
      if (next !== 'it' && next !== 'ro') return;
      setLang(next, { isManualOverride: true });
    });
  }

  window.LottoI18n = {
    getLang: function () { return currentLang; },
    setLang: setLang,
    t: t,
    apply: apply,
    hasSessionOverride: hasSessionOverride,
    getLocale: function () { return currentLang === 'ro' ? 'ro-RO' : 'it-IT'; },
  };

  bindGlobalLangButtons();
  apply(document);
})();
