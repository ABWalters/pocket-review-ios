// A folder picked in the inbox's preview, held until that pull request opens filtered to it.
let asked: { id: string; folder: string } | null = null;

export function askFolder(id: string, folder: string): void {
  asked = { id, folder };
}

export function takeFolder(id: string): string | null {
  const folder = asked?.id === id ? asked.folder : null;
  asked = null;
  return folder;
}
