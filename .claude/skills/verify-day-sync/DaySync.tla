------------------------------ MODULE DaySync ------------------------------
(***************************************************************************)
(* The day sync: a tap sets a day's count on the page, the count waits in  *)
(* localStorage, one loop per page sends it, and the server keeps the      *)
(* count that was set last. One action is what runs between two awaits in  *)
(* web/src/features/today/sync.ts, or one transaction on the server.       *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
  Pages,         \* which pages there are: "tab 1" and "tab 2" share the phone's localStorage,
                 \* "laptop" has its own
  TabsTogether,  \* TRUE: both tabs can be open at once. FALSE: one replaces the other
  LeavesToday,   \* TRUE: the owner also opens Plants or Account, which stops the page's sync
  Days,          \* how many days pass; only today and yesterday take a count
  Boxes,         \* BOTTLES_PER_DAY, 4 in the code
  MaxTaps,       \* how many taps there are on all pages together
  BadAnswers,    \* TRUE: an answer can be one the page can't use: cut off on its way, a 5xx, or a GET refused
  Stragglers,    \* TRUE: a request its page gave up on can still reach the server later
  FailsOn,       \* the days whose writes the server may answer with a 500 of its own
  TwoPeople,     \* TRUE: the session of a device can become somebody else's at any step, and its owner's again

  \* The code today has all of these fixes TRUE.
  AcceptKeepsNewer,   \* an accepted count leaves the map only if no newer tap replaced it
  RefusalKeepsNewer,  \* the same for a refused count
  SetTimes,           \* a count carries when it was set, and the server refuses an older one
  ReadsStoreFirst,    \* a page reads localStorage before it changes or sends what waits, and
                      \* runs its loop when another tab changed it (the storage event)
  StopIsFinal,        \* a stopped sync does nothing with the answer it was waiting for
  AsksAgain,          \* a GET that failed is tried again later, whatever was wrong with its answer
  KeepsUnread,        \* a 5xx, a 429 or a 2xx that can't be read is handled as a lost network, on a
                      \* send and on a GET: the count stays and the retry timer starts
  MovesFirst,         \* a page whose day is over goes to the new day before it asks for it, and a tap
                      \* on the old day's boxes counts nothing
  Remembers,          \* a page that has no answer yet and can't ask starts from the last one a page of
                      \* this device was given
  SetsAside,          \* a count the server failed on is set aside for this run of the loop, and the others go on
  HearsKept,          \* a page whose question failed before it had an answer takes the one another tab is given, when
                      \* the browser tells it of it (the storage event)
  NamesOwner          \* a request names the person its page is drawn for. The server refuses it when the session is
                      \* somebody else's, and the page keeps the count and tries again later

VARIABLES
  today,    \* the server's Bucharest day
  server,   \* [day -> [n, b, by]]  the days table: b bottles, set by tap n; by is who sent it
  stored,   \* [device -> [day -> [n, b]]]  localStorage, "orangery.pending.<username>"
  page,     \* [page -> its createDaySync: life, pend, answer, req, wanted, timer, event, news, aside], and gaveUp for
            \* the rules: TRUE while its loop stands still because the server failed. event and news are storage
            \* events on their way, for what waits and for the kept answer
  taps,     \* how many taps so far: tap n is newer than tap n - 1
  adrift,   \* requests that no page waits for any more
  kept,     \* [device -> answer]  localStorage, "orangery.today": the last answer a page was given
  \* The rest is only there for the rules.
  last,     \* [device -> [day -> [n, b]]]  the last count set there
  newest,   \* [day -> [n, b]]  the newest count the server has taken
  taken,    \* those of the taps in last whose count the server took
  told,     \* those of the taps in last whose count the page said was not saved
  lateWrite, \* TRUE once a stopped sync has written to localStorage
  strayTap  \* TRUE once a tap has counted for a day that was over

vars == <<today, server, stored, page, taps, adrift, kept, last, newest, taken, told, lateWrite, strayTap>>
rules == <<last, newest, taken, told, lateWrite, strayTap>>

Device(p) == IF p = "laptop" THEN "laptop" ELSE "phone"
Devices == {Device(p) : p \in Pages}
AllDays == 1..Days

NoCount == [n |-> 0, b |-> 0]
NothingWaits == [d \in AllDays |-> NoCount]
NoAnswer == [day |-> 0, b |-> [d \in AllDays |-> 0]]
NoRequest == [kind |-> "none", day |-> 0, n |-> 0, b |-> 0, at |-> "", reply |-> "", answer |-> NoAnswer]
Closed == [life |-> "closed", pend |-> NothingWaits, answer |-> NoAnswer, req |-> NoRequest,
           wanted |-> FALSE, timer |-> FALSE, event |-> FALSE, news |-> FALSE, aside |-> {}, gaveUp |-> FALSE]

(* The taps that are still the last on their device, of those given. *)
StillLast(set) == {n \in set : \E v \in Devices, d \in AllDays : last[v][d].n = n}

Waiting(map) == {d \in AllDays : map[d].n # 0}
Oldest(days) == CHOOSE d \in days : \A e \in days : d <= e

(* What waits, as the page knows it: its own copy, or localStorage with ReadsStoreFirst. *)
Known(p) == IF ReadsStoreFirst THEN stored[Device(p)] ELSE page[p].pend

(* moveOn(): the page goes to the phone's day. The phone's clock is right here, so its day is the server's *)
(* and the day the page asked on is its answer's.                                                          *)
MoveOn(pg) == [pg EXCEPT !.answer.day = IF pg.answer.day = 0 THEN 0 ELSE today]

(* wentOffline(): the loop stops, a timer is set, and the page moves to the phone's day. A page without an *)
(* answer first takes the kept one, which goes through the same move.                                      *)
WentOffline(p, pg) ==
  MoveOn([pg EXCEPT !.req = NoRequest, !.timer = TRUE, !.wanted = TRUE,
                    !.answer = IF Remembers /\ pg.answer.day = 0 THEN kept[Device(p)] ELSE pg.answer])

(* The waiting counts the server failed on in this run of the loop. A newer tap for the day is another count. *)
Aside(pg) == {d \in Waiting(pg.pend) : pg.pend[d].n \in pg.aside}
Sendable(pg) == Waiting(pg.pend) \ Aside(pg)

(* run(): what the loop does next. It goes on in the same task after each answer. Once only counts that were set *)
(* aside are left, it stops as it does without a network.                                                       *)
Loop(p, pg) ==
  IF Sendable(pg) # {}
  THEN LET d == Oldest(Sendable(pg))
       IN [pg EXCEPT !.req = [NoRequest EXCEPT !.kind = "send", !.day = d, !.at = "going",
                                               !.n = pg.pend[d].n, !.b = pg.pend[d].b]]
  ELSE IF pg.wanted
  THEN [pg EXCEPT !.req = [NoRequest EXCEPT !.kind = "fetch", !.at = "going"], !.wanted = FALSE]
  ELSE IF Aside(pg) # {}
  THEN [WentOffline(p, pg) EXCEPT !.gaveUp = TRUE]
  ELSE [pg EXCEPT !.req = NoRequest, !.aside = {}]

(* A new run starts with every count again. Whichever way its request ends, the page then has an answer, so a storage *)
(* event for the kept one that is still on its way changes nothing any more.                                         *)
Run(p, pg) == IF pg.req.kind # "none" THEN pg ELSE Loop(p, [pg EXCEPT !.aside = {}, !.gaveUp = FALSE, !.news = FALSE])

(* show() and cameOnline(): the timer goes on while a count that was set aside waits. *)
TimerAfter(pg) == pg.timer /\ Aside(pg) # {}

(* show(): the answer is on the page, and is kept for the next one. The pages go on as after. Another tab gets a  *)
(* storage event. It is left out for a tab that does nothing with it, having an answer, and for one with a request *)
(* out: that one may ask once more afterwards, which PageWakes does at any step.                                  *)
Keep(p, answer, after) ==
  /\ kept' = [kept EXCEPT ![Device(p)] = answer]
  /\ page' = [q \in Pages |->
       IF /\ HearsKept
          /\ q # p
          /\ after[q].life = "open"
          /\ after[q].answer.day = 0
          /\ after[q].req.kind = "none"
          /\ Device(q) = Device(p)
          /\ answer # kept[Device(p)]
       THEN [after[q] EXCEPT !.news = TRUE]
       ELSE after[q]]

(* ask(): what waits is read again, and the loop runs up to a new Today. *)
Ask(p, pg) == Run(p, [pg EXCEPT !.pend = Known(p), !.wanted = TRUE])

(* refresh(): with MovesFirst the page moves before it asks. *)
Refresh(p, pg) == Ask(p, IF MovesFirst THEN MoveOn(pg) ELSE pg)

(* store.save(map), then the page goes on as pg. Another tab gets a storage event. *)
Saved(p, map, pg) ==
  [q \in Pages |->
    IF q = p THEN pg
    ELSE IF /\ ReadsStoreFirst
            /\ page[q].life = "open"
            /\ Device(q) = Device(p)
            /\ map # stored[Device(p)]
    THEN [page[q] EXCEPT !.event = TRUE]
    ELSE page[q]]

Save(p, map, pg) ==
  /\ stored' = [stored EXCEPT ![Device(p)] = map]
  /\ page' = Saved(p, map, pg)

Init ==
  /\ today = 1
  /\ server = [d \in AllDays |-> [n |-> 0, b |-> 0, by |-> "nobody"]]
  /\ stored = [v \in Devices |-> NothingWaits]
  /\ page = [p \in Pages |-> Closed]
  /\ taps = 0
  /\ adrift = {}
  /\ kept = [v \in Devices |-> NoAnswer]
  /\ last = [v \in Devices |-> NothingWaits]
  /\ newest = [d \in AllDays |-> NoCount]
  /\ taken = {}
  /\ told = {}
  /\ lateWrite = FALSE
  /\ strayTap = FALSE

-----------------------------------------------------------------------------
(* The page *)

(* useToday's effect: createDaySync loads localStorage, then refresh(). *)
OpenPage(p) ==
  /\ page[p].life = "closed"
  /\ TabsTogether \/ \A q \in Pages : Device(q) = Device(p) => page[q].life # "open"
  /\ page' = [page EXCEPT ![p] =
       Loop(p, [Closed EXCEPT !.life = "open", !.pend = stored[Device(p)], !.wanted = TRUE])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* set(): Boxes.tsx sets the shown day to one bottle more or one less. With MovesFirst a tap on a day that is *)
(* over does what refresh() does and nothing else, so that tap is PageWakes.                                  *)
Tap(p) ==
  LET pg == page[p]
      d == pg.answer.day
      shown == IF pg.pend[d].n # 0 THEN pg.pend[d].b ELSE pg.answer.b[d]
  IN /\ pg.life = "open"
     /\ d # 0
     /\ MovesFirst => d = today
     /\ taps < MaxTaps
     /\ \E b \in {x \in 0..Boxes : x = shown + 1 \/ x + 1 = shown} :
          LET count == [n |-> taps + 1, b |-> b]
              map == [Known(p) EXCEPT ![d] = count]
          IN /\ Save(p, map, Run(p, [pg EXCEPT !.pend = map]))
             /\ last' = [last EXCEPT ![Device(p)][d] = count]
     /\ taken' = taken \ {last[Device(p)][d].n}
     /\ told' = told \ {last[Device(p)][d].n}
     /\ taps' = taps + 1
     /\ strayTap' = (strayTap \/ d # today)
     /\ UNCHANGED <<today, server, adrift, kept, newest, lateWrite>>

(* refresh(): the retry timer. *)
RetryTimer(p) ==
  /\ page[p].life = "open"
  /\ page[p].timer
  /\ page' = [page EXCEPT ![p] = Refresh(p, [page[p] EXCEPT !.timer = FALSE])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* refresh(): back online or shown again. *)
PageWakes(p) ==
  /\ page[p].life = "open"
  /\ page' = [page EXCEPT ![p] = Refresh(p, page[p])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* The midnight timer asks and doesn't move the page. *)
MidnightTimer(p) ==
  /\ page[p].life = "open"
  /\ page[p].answer.day # 0
  /\ page[p].answer.day < today
  /\ page' = [page EXCEPT ![p] = Ask(p, page[p])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* refresh() on a storage event: another tab has changed localStorage. *)
StorageEvent(p) ==
  /\ page[p].life = "open"
  /\ page[p].event
  /\ page' = [page EXCEPT ![p] = Refresh(p, [page[p] EXCEPT !.event = FALSE])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* changedElsewhere() for the kept answer: a page without one takes it and asks nothing, and its timer goes on. *)
KeptEvent(p) ==
  /\ page[p].life = "open"
  /\ page[p].news
  /\ page' = [page EXCEPT ![p] = MoveOn([@ EXCEPT !.news = FALSE, !.answer = kept[Device(p)], !.wanted = TRUE])]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* sendOne(), the server took the count. *)
SendAccepted(p) ==
  LET pg == page[p]
      r == pg.req
      known == Known(p)
      same == IF SetTimes THEN known[r.day].n = r.n ELSE known[r.day].b = r.b
      drops == known[r.day].n # 0 /\ (same \/ ~AcceptKeepsNewer)
      map == IF drops THEN [known EXCEPT ![r.day] = NoCount] ELSE known
      stopped == pg.life = "stopped"
  IN /\ r.kind = "send"
     /\ r.reply = "ok"
     /\ IF stopped /\ StopIsFinal
        THEN page' = [page EXCEPT ![p] = Closed] /\ UNCHANGED <<stored, kept, taken, lateWrite>>
        ELSE /\ stored' = [stored EXCEPT ![Device(p)] = map]
             /\ Keep(p, r.answer, Saved(p, map,
                  IF stopped THEN Closed
                  ELSE Loop(p, [pg EXCEPT !.pend = map, !.answer = r.answer,
                                          !.timer = TimerAfter([pg EXCEPT !.pend = map])])))
             \* A newer tap back to the same number of bottles is dropped too: fine while the server has them.
             /\ taken' = IF drops /\ known[r.day].b = r.b /\ server[r.day].b = r.b
                         THEN taken \cup StillLast({known[r.day].n}) ELSE taken
             /\ lateWrite' = (lateWrite \/ stopped)
     /\ UNCHANGED <<today, server, taps, adrift, last, newest, told, strayTap>>

(* sendOne(), the server refused the count or sent an answer the page can't read. *)
SendRefused(p) ==
  LET pg == page[p]
      r == pg.req
      known == Known(p)
      same == IF SetTimes THEN known[r.day].n = r.n ELSE known[r.day].b = r.b
      drops == known[r.day].n # 0 /\ (same \/ ~RefusalKeepsNewer)
      map == IF drops THEN [known EXCEPT ![r.day] = NoCount] ELSE known
      stopped == pg.life = "stopped"
  IN /\ r.kind = "send"
     /\ r.reply \in {"closed", "older", "bad"}
     /\ IF stopped /\ StopIsFinal
        THEN page' = [page EXCEPT ![p] = Closed] /\ UNCHANGED <<stored, told, lateWrite>>
        ELSE /\ Save(p, map, IF stopped THEN Closed ELSE Loop(p, [pg EXCEPT !.pend = map, !.wanted = TRUE]))
             \* "The count for Wednesday 10 March came too late" speaks for every count of that day.
             /\ told' = told \cup StillLast(
                  (IF drops \/ ~RefusalKeepsNewer THEN {r.n} ELSE {}) \cup
                  (IF drops /\ (r.reply = "closed" \/ known[r.day].b = r.b) THEN {known[r.day].n} ELSE {}))
             /\ lateWrite' = (lateWrite \/ stopped)
     /\ UNCHANGED <<today, server, taps, adrift, kept, last, newest, taken, strayTap>>

(* sendOne(), the server failed on the count. Without SetsAside the loop stops here, and the other days wait. *)
SendFailed(p) ==
  LET pg == page[p]
      tried == [pg EXCEPT !.pend = Known(p), !.aside = @ \cup {pg.req.n}]
  IN /\ pg.req.kind = "send"
     /\ pg.req.reply = "failed"
     /\ page' = [page EXCEPT ![p] =
          IF pg.life = "stopped" THEN Closed
          ELSE IF SetsAside THEN Loop(p, tried)
          ELSE [WentOffline(p, tried) EXCEPT !.gaveUp = TRUE]]
     /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* fetchOne(), with Today. *)
FetchAnswered(p) ==
  LET pg == page[p]
  IN /\ pg.req.kind = "fetch"
     /\ pg.req.reply = "ok"
     /\ IF pg.life = "stopped"
        THEN page' = [page EXCEPT ![p] = Closed] /\ UNCHANGED kept
        ELSE Keep(p, pg.req.answer, [page EXCEPT ![p] =
               Loop(p, [pg EXCEPT !.pend = Known(p), !.answer = pg.req.answer,
                                  !.timer = TimerAfter([pg EXCEPT !.pend = Known(p)])])])
     /\ UNCHANGED <<today, server, stored, taps, adrift, rules>>

(* fetchOne(), refused or with an answer the page can't use. Without AsksAgain nothing starts the loop again. *)
FetchFailed(p) ==
  LET pg == page[p]
  IN /\ pg.req.kind = "fetch"
     /\ pg.req.reply = "bad"
     /\ page' = [page EXCEPT ![p] =
          IF pg.life = "stopped" THEN Closed
          ELSE IF AsksAgain THEN WentOffline(p, pg)
          ELSE [pg EXCEPT !.req = NoRequest]]
     /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* sendOne() or fetchOne(), refused because the session is somebody else's: the page goes on as without a network. *)
(* disown() has forgotten the kept answer by then. The session's answer comes after it: the page is closed when it   *)
(* becomes the other person's (ClosePage), or asks again when it is its owner's after all (PageWakes).               *)
RefusedAsTheirs(p) ==
  LET pg == page[p]
  IN /\ pg.req.kind # "none"
     /\ pg.req.reply = "theirs"
     /\ page' = [page EXCEPT ![p] =
          IF pg.life = "stopped" THEN Closed ELSE [WentOffline(p, pg) EXCEPT !.answer = MoveOn(pg).answer]]
     /\ kept' = [kept EXCEPT ![Device(p)] = NoAnswer]
     /\ UNCHANGED <<today, server, stored, taps, adrift, rules>>

Leaves(p) ==
  IF Stragglers /\ page[p].req.kind = "send" /\ page[p].req.at = "going"
  THEN adrift \cup {[day |-> page[p].req.day, n |-> page[p].req.n, b |-> page[p].req.b]}
  ELSE adrift

(* sendOne() or fetchOne(), no network: before the server got the request, or on the answer's way back. *)
NetworkFails(p) ==
  LET pg == page[p]
  IN /\ pg.req.kind # "none"
     /\ page' = [page EXCEPT ![p] = IF pg.life = "stopped" THEN Closed ELSE WentOffline(p, pg)]
     /\ adrift' = Leaves(p)
     /\ UNCHANGED <<today, server, stored, taps, kept, rules>>

(* stop(): the owner opens Plants or Account. The request under way is not aborted. *)
LeaveToday(p) ==
  /\ LeavesToday
  /\ page[p].life = "open"
  /\ page' = [page EXCEPT ![p] = IF page[p].req.kind = "none" THEN Closed ELSE [@ EXCEPT !.life = "stopped"]]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* The browser closes the tab, or Android ends it. *)
ClosePage(p) ==
  /\ page[p].life # "closed"
  /\ page' = [page EXCEPT ![p] = Closed]
  /\ adrift' = Leaves(p)
  /\ UNCHANGED <<today, server, stored, taps, kept, rules>>

-----------------------------------------------------------------------------
(* The server *)

(* writeDay(): today and yesterday are open. With SetTimes a count set before the stored one is refused; *)
(* without it the last count to arrive is kept.                                                          *)
Refusal(r) ==
  IF r.day # today /\ r.day + 1 # today THEN "closed"
  ELSE IF SetTimes /\ r.n < server[r.day].n THEN "older"
  ELSE "none"

Takes(writer, r) ==
  /\ server' = [server EXCEPT ![r.day] = [n |-> r.n, b |-> r.b, by |-> writer]]
  /\ newest' = IF r.n > newest[r.day].n THEN [newest EXCEPT ![r.day] = [n |-> r.n, b |-> r.b]] ELSE newest
  /\ taken' = taken \cup StillLast({r.n})

Today(table) == [day |-> today, b |-> [d \in AllDays |-> table[d].b]]

(* The page guard, for a request that finds the session somebody else's. The session can change at any step, so this *)
(* can be any request. NamesOwner is FALSE only to test the model: the session alone then says whose answer it is.   *)
ArrivesAsTheirs(p) ==
  LET r == page[p].req
      counts == [d \in AllDays |-> IF d = r.day THEN r.b ELSE 0]
  IN /\ TwoPeople
     /\ r.kind # "none"
     /\ r.at = "going"
     /\ page' = [page EXCEPT ![p].req.at = "back",
                             ![p].req.reply = IF NamesOwner THEN "theirs" ELSE "ok",
                             ![p].req.answer = IF NamesOwner THEN NoAnswer ELSE [day |-> today, b |-> counts]]
     /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* PUT /api/days/:day *)
PutDay(p) ==
  LET r == page[p].req
  IN /\ r.kind = "send"
     /\ r.at = "going"
     /\ IF Refusal(r) # "none"
        THEN /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = Refusal(r)]
             /\ UNCHANGED <<server, newest, taken>>
        ELSE /\ Takes(Device(p), r)
             /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = "ok",
                                     ![p].req.answer = Today(server')]
     /\ UNCHANGED <<today, stored, taps, adrift, kept, last, told, lateWrite, strayTap>>

(* PUT /api/days/:day, answered with the server's own 500: it failed before it stored the count, or after. *)
PutFails(p) ==
  LET r == page[p].req
  IN /\ r.kind = "send"
     /\ r.at = "going"
     /\ r.day \in FailsOn
     /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = "failed"]
     /\ \/ UNCHANGED <<server, newest, taken>>
        \/ Refusal(r) = "none" /\ Takes(Device(p), r)
     /\ UNCHANGED <<today, stored, taps, adrift, kept, last, told, lateWrite, strayTap>>

(* GET /api/today *)
GetToday(p) ==
  /\ page[p].req.kind = "fetch"
  /\ page[p].req.at = "going"
  /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = "ok", ![p].req.answer = Today(server)]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* An answer cut off on its way after the server did the work, or a 502 while the server restarts. *)
(* With KeepsUnread the page does with it what it does with a lost network: that is NetworkFails.  *)
AnswerGoesBad(p) ==
  /\ BadAnswers
  /\ ~KeepsUnread
  /\ page[p].req.kind # "none"
  /\ page[p].req.reply # "bad"
  /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = "bad", ![p].req.answer = NoAnswer]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* GET /api/today, refused before it reaches the server: a 403 or a 404 from something in front of it. *)
(* KeepsUnread speaks of answers that say nothing, so this one stays apart from AnswerGoesBad.         *)
GetRefused(p) ==
  /\ BadAnswers
  /\ page[p].req.kind = "fetch"
  /\ page[p].req.at = "going"
  /\ page' = [page EXCEPT ![p].req.at = "back", ![p].req.reply = "bad"]
  /\ UNCHANGED <<today, server, stored, taps, adrift, kept, rules>>

(* PUT /api/days/:day from a page that no longer waits for the answer. *)
StragglerArrives ==
  /\ \E r \in adrift :
       /\ adrift' = adrift \ {r}
       /\ IF Refusal(r) # "none" THEN UNCHANGED <<server, newest, taken>> ELSE Takes("a straggler", r)
  /\ UNCHANGED <<today, stored, page, taps, kept, last, told, lateWrite, strayTap>>

Midnight ==
  /\ today < Days
  /\ today' = today + 1
  /\ UNCHANGED <<server, stored, page, taps, adrift, kept, rules>>

Next ==
  \/ \E p \in Pages : OpenPage(p)
  \/ \E p \in Pages : Tap(p)
  \/ \E p \in Pages : RetryTimer(p)
  \/ \E p \in Pages : PageWakes(p)
  \/ \E p \in Pages : MidnightTimer(p)
  \/ \E p \in Pages : StorageEvent(p)
  \/ \E p \in Pages : KeptEvent(p)
  \/ \E p \in Pages : SendAccepted(p)
  \/ \E p \in Pages : SendRefused(p)
  \/ \E p \in Pages : SendFailed(p)
  \/ \E p \in Pages : FetchAnswered(p)
  \/ \E p \in Pages : FetchFailed(p)
  \/ \E p \in Pages : RefusedAsTheirs(p)
  \/ \E p \in Pages : NetworkFails(p)
  \/ \E p \in Pages : LeaveToday(p)
  \/ \E p \in Pages : ClosePage(p)
  \/ \E p \in Pages : ArrivesAsTheirs(p)
  \/ \E p \in Pages : PutDay(p)
  \/ \E p \in Pages : PutFails(p)
  \/ \E p \in Pages : GetToday(p)
  \/ \E p \in Pages : AnswerGoesBad(p)
  \/ \E p \in Pages : GetRefused(p)
  \/ StragglerArrives
  \/ Midnight

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
(* The rules *)

(* 1. A count set on a device reaches the server, or the page says it was not saved. Until   *)
(* then it waits, in localStorage or on an open page. A newer tap on the device replaces it. *)
NoCountIsLost ==
  \A v \in Devices, d \in AllDays :
    LET n == last[v][d].n
    IN \/ n = 0
       \/ n \in taken \cup told
       \/ stored[v][d].n = n
       \/ \E p \in Pages : Device(p) = v /\ page[p].life = "open" /\ page[p].pend[d].n = n

(* 1, while the page is open: it is sending what waits, or it will try again by itself. *)
WhatWaitsIsSent ==
  \A p \in Pages :
    page[p].life = "open" /\ Waiting(page[p].pend) # {} =>
      page[p].req.kind # "none" \/ page[p].timer \/ page[p].event

(* 2. An older count never replaces a newer one for the same day. *)
NewestCountStays == \A d \in AllDays : server[d].b = newest[d].b

(* 3. Once nothing waits and the page has nothing left to ask, it shows the server's count, *)
(* unless another device, or a request the page had given up on, has changed that since.     *)
PageShowsTheServersCount ==
  \A p \in Pages :
    LET pg == page[p]
    IN /\ pg.life = "open"
       /\ pg.answer.day # 0
       /\ pg.req.kind = "none"
       /\ ~pg.timer
       /\ ~pg.event
       /\ Waiting(pg.pend) = {}
       => \A d \in AllDays : pg.answer.b[d] = server[d].b \/ server[d].by # Device(p)

(* 4. A page that was closed or replaced never writes to the waiting counts again. *)
StoppedPageIsSilent == ~lateWrite

(* 5. A tap counts for the day it is made on. *)
TapCountsForItsDay == ~strayTap

(* 6. A page that can't ask the server has boxes to tap, if a page of this device was ever given an answer. A page *)
(* with a request out is asking: whichever way that ends, it has boxes then.                                      *)
OpensWithoutASignal ==
  \A p \in Pages :
    LET pg == page[p]
    IN /\ pg.life = "open"
       /\ pg.timer
       /\ pg.req.kind = "none"
       /\ ~pg.news
       /\ kept[Device(p)].day # 0
       => pg.answer.day # 0

(* 7. A page that stops because the server failed on one day has tried every count that waits. *)
OneDayHoldsUpNoOther ==
  \A p \in Pages :
    page[p].life = "open" /\ page[p].gaveUp => \A d \in Waiting(page[p].pend) : page[p].pend[d].n \in page[p].aside
=============================================================================
