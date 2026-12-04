// BETA M409 s2 check: RETIRED (M402 s6 step 0, 12-04). It asserted the s2 cloud radii (Monsoon Veil 7 m, Hush 5 m), which M409 s3
// (e47392d4) replaced with the open-world zone (cast.ts openAreaRadius: 3.5 / 2.5). Its every leg (bench ring + cloud dome, a
// spirit move ring-only, the open-world casts) lives on in scripts/m409s3-keeper-cloud-radius-check.mts with the s3 radii, so this
// file only forwards there (same flags: --url, --shots).
//   OWNER_KEY=... npx tsx scripts/m409s2-keeper-cloud-check.mts [--url https://ather.games] [--shots <dir>]
await import('./m409s3-keeper-cloud-radius-check.mts')
