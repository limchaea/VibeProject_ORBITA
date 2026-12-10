# OUR ORBIT

OUR ORBIT adds friend connections and private study spaces to ORBITA. Personal records remain under `users/{uid}`; shared data uses separate Firestore collections.

## Firestore data model

| Path | Purpose | Access |
| --- | --- | --- |
| `orbitProfiles/{uid}` | Friend-visible nickname, short bio, interests, public goal, friend code | Owner, accepted friends; authenticated code lookup is limited to a direct document read |
| `friendCodes/{code}` | Maps a six-character invite code to a Firebase UID | Authenticated exact-code reads; list access denied |
| `friendRequests/{sortedUidPair}` | Pending, accepted, or declined two-way request | Only sender and recipient |
| `friendships/{sortedUidPair}` | Accepted relationship | Only the two UIDs in the relationship |
| `studyGroups/{groupId}` | Group summary and member UID index | Active members and invitees |
| `studyGroups/{groupId}/members/{uid}` | Owner, member, and invitation status | Group members/invitees; invitee controls own response |
| `studyGroups/{groupId}/tasks/{taskId}` | Shared task metadata | Active group members |
| `studyGroups/{groupId}/tasks/{taskId}/completions/{uid}` | Per-member task completion | Group members read; each member writes their own status |
| `studyGroups/{groupId}/events/{eventId}` | Shared calendar events | Active group members |
| `studyGroups/{groupId}/activities/{activityId}` | Small group activity log | Active group members |

The app never copies a study event into the private calendar. A friend profile contains only the OUR ORBIT profile fields; resumes, applications, private calendar entries, TODOs, and career records are not read or copied.

## First use

1. Sign in with a Firebase account and open **OUR ORBIT → Friends**.
2. Share the six-character code shown there. A friend enters that code and sends a request; the recipient accepts it.
3. Create a study, then invite an accepted friend. The invitee must accept before viewing group tasks, events, and activity.
4. Members can create shared TODOs and mark their own completion independently. Group events remain in the shared calendar view.

Profile photos and uploads are deferred. The initial profile uses a nickname initial.

## Deploy Firestore rules and indexes

`firebase.json`, `firestore.rules`, and `firestore.indexes.json` are prepared locally. The rules are **not yet deployed**. With Firebase CLI installed and authenticated to the project selected by `.firebaserc`, run from the repository root:

```powershell
firebase deploy --only firestore:rules,firestore:indexes
```

Until this deploy completes, the current restrictive rules reject OUR ORBIT collection access. Keep the existing `users/{uid}` ownership rules intact when reviewing or deploying.

## Validation

- `npx tsc --noEmit` — passed.
- `npm run build` — passed; Vite reports the existing large JavaScript chunk warning.
- `node --test tests/*.test.mjs` — 14 passed.
- Python tests were not run because the configured Windows `python.exe` launcher could not start.
- Firestore emulator/security-rule tests were not run because Firebase CLI/emulator is not installed in this environment.
