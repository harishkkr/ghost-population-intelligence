// Explicit DEMO mapping from dataset species_id/guild (SP01-SP10)
// to low-poly 3D animal silhouettes. The source CSVs do NOT contain
// deer, tiger, snake, or fox labels; all animal names are marked "demo".

export const DEMO_ANIMAL_MAP = {
  SP01: { animal: 'Bird (demo)', type: 'bird', guild: 'canopy_bird' },
  SP02: { animal: 'Deer (demo)', type: 'deer', guild: 'ground_mammal' },
  SP03: { animal: 'Snake (demo)', type: 'snake', guild: 'amphibian' },
  SP04: { animal: 'Fox (demo)', type: 'fox', guild: 'nocturnal_mammal' },
  SP05: { animal: 'Bird (demo)', type: 'bird', guild: 'understory_bird' },
  SP06: { animal: 'Bird (demo)', type: 'bird', guild: 'canopy_bird' },
  SP07: { animal: 'Tiger (demo)', type: 'tiger', guild: 'ground_mammal' },
  SP08: { animal: 'Snake (demo)', type: 'snake', guild: 'amphibian' },
  SP09: { animal: 'Fox (demo)', type: 'fox', guild: 'nocturnal_mammal' },
  SP10: { animal: 'Bird (demo)', type: 'bird', guild: 'understory_bird' },
};

export function getDemoAnimalInfo(speciesId) {
  return (
    DEMO_ANIMAL_MAP[speciesId] ?? {
      animal: `${speciesId} (demo)`,
      type: 'bird',
      guild: 'unknown',
    }
  );
}
