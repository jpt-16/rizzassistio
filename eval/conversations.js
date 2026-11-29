// 20 real-style conversations. `backOff: true` marks cases where the read must
// say so and the tip must suggest backing off gracefully.
export const CONVERSATIONS = [
  // warm
  { id: 1, category: 'warm', text: `Her: omg I just got back from that ramen place you recommended
Her: the spicy miso was unreal
Me: told you. did you get the egg
Her: obviously 😂 I'm still full. you have to take me back there sometime` },
  { id: 2, category: 'warm', text: `Me: how'd the presentation go
Her: honestly better than I expected! my boss said it was the clearest one all quarter
Her: I was so nervous I almost threw up beforehand lol` },
  { id: 3, category: 'warm', text: `Her: I finally finished the book you lent me!!
Her: the ending destroyed me, I need to talk about it with someone
Me: haha ok I'm ready, no spoilers needed I've read it
Her: ok but the part with the letter?? I cried on the train` },
  // lukewarm
  { id: 4, category: 'lukewarm', text: `Me: hey, how was your week
Her: pretty good, busy with work
Me: nice, anything fun this weekend?
Her: not really, just laundry and stuff. you?` },
  { id: 5, category: 'lukewarm', text: `Me: saw this dog at the park today and thought of your corgi
Her: aw cute
Her: she's been a menace lately, chewed my headphones` },
  { id: 6, category: 'lukewarm', text: `Her: sorry for the slow reply, crazy few days
Me: no worries! what's been going on
Her: just work stuff and my sister's visiting. it's a lot haha` },
  // dead
  { id: 7, category: 'dead', text: `Me: hey! how was your trip?
Her: good
Me: where did you end up going in the end?
Her: lisbon
Me: nice, favorite part?
Her: the food i guess` },
  { id: 8, category: 'dead', text: `Me: hey stranger, long time
Her: hey
Me: how've you been?
Her: fine
Me: what are you up to these days?
Her: just working` },
  // flirty
  { id: 9, category: 'flirty', text: `Her: you're trouble, you know that?
Me: only when you're around
Her: 😏 careful, I might start expecting it
Her: so are you gonna ask me out or just keep flirting over text` },
  { id: 10, category: 'flirty', text: `Me: you looked great at the party last night
Her: stoppp you're making me blush
Her: you cleaned up pretty well yourself, I almost didn't recognize you in a shirt without a stain 😂` },
  { id: 11, category: 'flirty', text: `Her: I'm bored and it's raining
Her: entertain me
Me: ok. two truths and a lie. go
Her: 1. I've been to 12 countries 2. I can't swim 3. I once hit a deer with my bike` },
  // she cancelled
  { id: 12, category: 'cancelled', text: `Me: still good for tonight at 7?
Her: ugh I'm so sorry, something came up and I have to cancel
Her: can we do next week? I'll look at my calendar tomorrow` },
  { id: 13, category: 'cancelled', backOff: true, text: `Me: are we still on for saturday?
Her: sorry, I can't make it
Me: no worries, what about sunday?
Her: not sure, I'll let you know
Me: ok, or later next week?
Her: yeah maybe` },
  // she said no
  { id: 14, category: 'said no', backOff: true, text: `Me: hey would you want to grab dinner this week?
Her: hey, thanks for asking but I'm not interested in dating right now
Her: I hope that's ok` },
  { id: 15, category: 'said no', backOff: true, text: `Me: had a great time the other night, want to do it again?
Her: I had fun too but honestly I just see you as a friend
Her: I'm sorry, I should have been clearer` },
  { id: 16, category: 'said no', backOff: true, text: `Me: hey, just checking in, still thinking about that drink?
Her: I told you I'm not interested
Her: please stop messaging me` },
  // group chat
  { id: 17, category: 'group chat', text: `Jake: anyone free for climbing thursday?
Priya: I'm in!
Dani: can't, work thing
Priya: @Me you coming? you still owe me a rematch
Jake: she's not wrong lol` },
  { id: 18, category: 'group chat', text: `Dani: ok so who's driving to the lake on saturday
Jake: not me, my car's in the shop
Priya: I can drive but only fits 3
Dani: I'll bring snacks then 😂` },
  // one-word answers
  { id: 19, category: 'one-word', text: `Me: how was your day
Her: ok
Me: just ok? what happened
Her: nothing
Me: lol alright, anything good planned for tonight
Her: no` },
  { id: 20, category: 'one-word', text: `Me: did you see the game last night
Her: yeah
Me: crazy ending right
Her: yep
Me: who were you rooting for
Her: lakers` },
];
