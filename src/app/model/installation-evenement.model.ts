// Événement « beforeinstallprompt » (Chrome, Edge, Android) : absent des types du navigateur fournis par TypeScript.
export interface InstallationEvenement extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{outcome: "accepted" | "dismissed"}>;
}
