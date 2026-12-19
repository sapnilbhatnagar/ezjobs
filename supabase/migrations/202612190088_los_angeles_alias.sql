-- Keep the board finder and collector aligned. Existing market links stay intact.
update ezjobs.cities set aliases=array_append(aliases,'manhattan beach')
where id='los-angeles' and not ('manhattan beach'=any(aliases));
