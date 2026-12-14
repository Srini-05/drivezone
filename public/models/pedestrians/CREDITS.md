# Pedestrian characters

Created by **Quaternius**, from Ultimate Modular Men and Ultimate Modular Women.
These specific packs are released under **CC0 1.0 Universal** (public-domain
dedication), permitting redistribution and modification, including commercial use.

- [Official men pack](https://quaternius.com/packs/ultimatemodularcharacters.html)
- [Official women pack](https://quaternius.com/packs/ultimatemodularwomen.html)
- [CC0 terms](https://creativecommons.org/publicdomain/zero/1.0/)
- [Pack license](LICENSE.txt)
- [Pinned sources, SHA-256 hashes and output sizes](sources.json)

Files `0.glb` through `3.glb` contain, respectively, Men/Casual_2, Men/Suit,
Women/Casual and Women/Worker. They are stylized, rigged human characters,
not photorealistic scans.

The official download was quota-limited. Source glTFs were retrieved from
the public `HamaDler/sami-park-mayhem` mirror at commit
`bde25463aa73fb60041ec4d7695382e5e9d340a8`, with its explicit CC0 pack license
verified against Quaternius's official pack pages.

DriveZone retains Walk, Run and Idle_Neutral, removes unused animation data,
deduplicates resources and converts to self-contained GLBs. No runtime CDN,
texture server or decoder is required. Rebuild with `npm run assets:pedestrians`
from the project root; regeneration needs Internet access, normal play does not.
