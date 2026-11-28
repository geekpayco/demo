// While an intents pay modal is open it owns the wallet extension's active chain - it
// switches to the deposit chain (base, arbitrum, ...) before transferring. The legacy wallet
// sidebar checks this gate before force-switching the extension back to the protocol chain,
// because the two switching against each other builds the transfer on the wrong network.
let intentsPayOpen = false

export const setIntentsPayOpen = (isOpen: boolean): void => {
	intentsPayOpen = isOpen
}

export const isIntentsPayOpen = (): boolean => intentsPayOpen
