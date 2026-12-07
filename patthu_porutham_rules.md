# Patthu Porutham (பத்துப் பொருத்தம்): Matching and Scoring Rules

Tamil Nadu style marriage matching of a bride (பெண்) and groom (ஆண்) from each one's **Janma Nakshatra** (birth star) and **Janma Rasi** (Moon sign).

> **Primary sources:** the two books in the "Jadhagam" folder.
> **J** = *Jothidam* (Hariram Thejus), PDF pages 65–70. **K** = *Kudumba Jothidam*, printed pages 139–150.
> Where J and K disagree, K is followed unless noted. Every such choice is listed in section 8.

## 1. Inputs and conventions

- Required: star (1–27), pada (1–4) and Moon sign (1–12) of both.
- **Count** = from the bride's star to the groom's star, counting the bride's star as 1:
  `count = ((groom_star - bride_star + 27) % 27) + 1`
- **Rasi count** = `((groom_rasi - bride_rasi + 12) % 12) + 1`
- Grades: **Uthamam** (full) = 1, **Madhyamam** (partial) = ½, **Adhamam / Porutham illai** = 0.

## 2. Master star table

(M)/(F) is the gender of the yoni animal.

| # | Star | Tamil | Rasi (padas) | Gana | Yoni | Rajju |
|--|--|--|--|--|--|--|
|1|Aswini|அஸ்வினி|Mesham|Deva|Horse (M)|Paada|
|2|Bharani|பரணி|Mesham|Manushya|Elephant (M)|Thodai|
|3|Karthigai|கார்த்திகை|Mesham 1, Rishabam 2–4|Rakshasa|Goat (F)|Udhara|
|4|Rohini|ரோகிணி|Rishabam|Manushya|Snake (M)|Kanda|
|5|Mirugasirisham|மிருகசீரிடம்|Rishabam 1–2, Mithunam 3–4|Deva|Snake (F)|Siro|
|6|Thiruvathirai|திருவாதிரை|Mithunam|Manushya|Dog (F)|Kanda|
|7|Punarpoosam|புனர்பூசம்|Mithunam 1–3, Kadagam 4|Deva|Cat (F)|Udhara|
|8|Poosam|பூசம்|Kadagam|Deva|Goat (M)|Thodai|
|9|Ayilyam|ஆயில்யம்|Kadagam|Rakshasa|Cat (M)|Paada|
|10|Magam|மகம்|Simmam|Rakshasa|Rat (M)|Paada|
|11|Pooram|பூரம்|Simmam|Manushya|Rat (F)|Thodai|
|12|Uthiram|உத்திரம்|Simmam 1, Kanni 2–4|Manushya|Cow (M)|Udhara|
|13|Hastham|அஸ்தம்|Kanni|Deva|Buffalo (F)|Kanda|
|14|Chithirai|சித்திரை|Kanni 1–2, Thulam 3–4|Rakshasa|Tiger (F)|Siro|
|15|Swathi|சுவாதி|Thulam|Deva|Buffalo (M)|Kanda|
|16|Visakam|விசாகம்|Thulam 1–3, Viruchigam 4|Rakshasa|Tiger (M)|Udhara|
|17|Anusham|அனுஷம்|Viruchigam|Deva|Deer (F)|Thodai|
|18|Kettai|கேட்டை|Viruchigam|Rakshasa|Deer (M)|Paada|
|19|Moolam|மூலம்|Dhanusu|Rakshasa|Dog (M)|Paada|
|20|Pooradam|பூராடம்|Dhanusu|Manushya|Monkey (M)|Thodai|
|21|Uthiradam|உத்திராடம்|Dhanusu 1, Magaram 2–4|Manushya|Mongoose (M)|Udhara|
|22|Thiruvonam|திருவோணம்|Magaram|Deva|Monkey (F)|Kanda|
|23|Avittam|அவிட்டம்|Magaram 1–2, Kumbam 3–4|Rakshasa|Lion (F)|Siro|
|24|Sathayam|சதயம்|Kumbam|Rakshasa|Horse (F)|Kanda|
|25|Poorattathi|பூரட்டாதி|Kumbam 1–3, Meenam 4|Manushya|Lion (M)|Udhara|
|26|Uthirattathi|உத்திரட்டாதி|Meenam|Manushya|Cow (F)|Thodai|
|27|Revathi|ரேவதி|Meenam|Deva|Elephant (F)|Paada|

## 3. The ten poruthams

### 3.1 Dina (தினப் பொருத்தம்): health, daily wellbeing
- **Uthamam:** count is 2, 4, 6, 8, 9, 11, 13, 15, 18, 20, 24 or 26.
- **Otherwise:** no match.
- **Same star (Eka Nakshatram):**

| Result | Stars |
|--|--|
| Uthamam | Rohini, Thiruvathirai, Magam, Hastham, Visakam, Thiruvonam, Uthirattathi, Revathi |
| Madhyamam | Aswini, Karthigai, Mirugasirisham, Punarpoosam, Poosam, Pooram, Uthiram, Chithirai, Anusham, Pooradam, Uthiradam |
| No match | Bharani, Ayilyam, Swathi, Kettai, Moolam, Avittam, Sathayam, Poorattathi |

**Count 27:** reject if the signs differ; Uthamam if both are in the same sign (J, K).

**Vadha (7th) and Vainasika (22nd):** a count of 7 from bride to groom (22 from groom to bride) is to be rejected. **Exceptions**, which are auspicious (J, K). Score 1:

| Bride | Groom |
|--|--|
| Thiruvathirai | Uthiram |
| Pooram | Anusham |
| Poosam | Chithirai |
| Punarpoosam | Hastham |
| Poorattathi | Rohini |
| Uthiradam | Revathi |
| Moolam | Poorattathi |
| Bharani | Poosam |

- Other points named: 10th star (Karma), 19th (Anujanma), 4th pada of the 22nd star (Vainasikam).
- K p.150: bride Hastham (Kanni) with groom Punarpoosam (Mithunam, padas 1–3) may be joined, as both sign lords are Mercury.

**Same sign (Eka Rasi) order** (J, K), applies to Dina and Rasi:
- The groom's star or pada should come first. Bride's first is undesirable.
- Reject if the groom's star is Bharani, Avittam or Poosam, even when it comes first.
- Acceptable even with the bride's first: Sathayam, Aswini, Hastham, Swathi, Karthigai, Pooradam, Rohini, Magam.
- K notes that some books also call Bharani, Pooradam, Ayilyam, Hastham, Mirugasirisham and Sathayam auspicious as a shared star. This conflicts with the table above and is not applied.

### 3.2 Gana (கணப் பொருத்தம்): temperament

| Bride \ Groom | Deva | Manushya | Rakshasa |
|--|--|--|--|
| **Deva** | 1 | ½ | 0 |
| **Manushya** | 1 | 1 | ½ (only if other poruthams support) |
| **Rakshasa** | 0 | 0 | 0 |

### 3.3 Mahendra (மகேந்திரப் பொருத்தம்): children, prosperity
- **Match (1):** count is 4, 7, 10, 13, 16, 19, 22 or 25.
- Otherwise 0.

### 3.4 Sthree Deergham (ஸ்திரீ தீர்க்கம்): bride's long-term welfare

| Count | Score |
|--|--|
| above 13 | 1 (Uthamam) |
| 10–13 | ½ (Madhyamam, J) |
| 9 or less | 0 |

- Some accept anything above 7 (J, K).

### 3.5 Yoni (யோனிப் பொருத்தம்): physical compatibility
**Enemy pairs score 0:** Horse–Buffalo, Elephant–Lion, Goat–Monkey, Snake–Mongoose, Dog–Deer, Rat (or bandicoot)–Cat, Cow–Tiger. Magam and Pooram are the bandicoot (பெருச்சாளி).

For non-enemy animals, including the same animal (J p.69):

| Groom's yoni | Bride's yoni | Score |
|--|--|--|
| Male | Female | 1 |
| Female | Female | 1 |
| Male | Male | ½ |
| Female | Male | 0 |

K confirms the male and female stars in section 2. Uthiradam has no partner star there, and its "male" marking is not from the books.

### 3.6 Rasi (ராசிப் பொருத்தம்): family harmony and lineage
Use the rasi count (bride to groom).

| Rasi count | Score |
|--|--|
| 1 (same sign) | 1, subject to the Eka Rasi order rules in 3.1 |
| 7 | 1, except Kadagam–Magaram and Simmam–Kumbam (0) |
| 9, 10, 11 | 1 |
| 3, 4, 5 | ½ |
| 2, 8 | 0 |
| 6 | 1 if a friendly pair below, else 0 |
| 12 | 1 if the bride's sign is Rishabam, Kadagam, Kanni, Viruchigam, Magaram or Meenam, else 0 |

**Anukoola Shashtashtakam** (K p.147), bride's sign → groom's sign: Mesham → Kanni, Dhanusu → Rishabam, Thulam → Meenam, Kumbam → Kadagam, Mithunam → Viruchigam.

### 3.7 Rasi Adhipathi (ராசி அதிபதி): friendship of the sign lords
Lords: Mesham/Viruchigam = Mars; Rishabam/Thulam = Venus; Mithunam/Kanni = Mercury; Kadagam = Moon; Simmam = Sun; Dhanusu/Meenam = Jupiter; Magaram/Kumbam = Saturn.

| Planet | Friends | Neutral | Enemies |
|--|--|--|--|
| Sun | Moon, Mars, Jupiter | Mercury | Venus, Saturn |
| Moon | Sun, Mercury | Mars, Jupiter, Venus, Saturn | none |
| Mars | Sun, Moon, Jupiter | Venus, Saturn | Mercury |
| Mercury | Sun, Venus | Mars, Jupiter, Saturn | Moon |
| Jupiter | Sun, Moon, Mars | Saturn | Mercury, Venus |
| Venus | Mercury, Saturn | Mars, Jupiter | Sun, Moon |
| Saturn | Mercury, Venus | Jupiter | Sun, Moon, Mars |

Check the relationship in both directions:

| Combination | Score |
|--|--|
| Same lord, friend + friend, friend + neutral | 1 |
| Friend + enemy | ½ |
| Neutral + neutral | ½ (assumption: K is silent, J would give 0) |
| Neutral + enemy, enemy + enemy | 0 |

### 3.8 Vasya (வசியப் பொருத்தம்): mutual attraction

| Bride's rasi | Vasya (groom's) rasis |
|--|--|
| Mesham | Simmam, Viruchigam |
| Rishabam | Kadagam, Thulam |
| Mithunam | Kanni |
| Kadagam | Viruchigam, Dhanusu |
| Simmam | Magaram |
| Kanni | Rishabam, Meenam |
| Thulam | Magaram |
| Viruchigam | Kadagam, Kanni |
| Dhanusu | Meenam |
| Magaram | Kumbam |
| Kumbam | Meenam |
| Meenam | Magaram |

- Groom's rasi in the bride's list: 1.
- Only the bride's rasi in the groom's list: ½ (J).
- Neither: 0.

### 3.9 Rajju (ரஜ்ஜுப் பொருத்தம்): longevity of the marriage. **Most critical**

| Rajju | Body part | Stars | Traditional fear if both share it |
|--|--|--|--|
| Siro | Head | Mirugasirisham, Chithirai, Avittam | Husband's life |
| Kanda | Neck | Rohini, Thiruvathirai, Hastham, Swathi, Thiruvonam, Sathayam | Wife's life |
| Udhara | Stomach | Karthigai, Punarpoosam, Uthiram, Visakam, Uthiradam, Poorattathi | Loss of children |
| Thodai (Ooru) | Thigh | Bharani, Poosam, Pooram, Anusham, Pooradam, Uthirattathi | Poverty |
| Paada | Foot | Aswini, Ayilyam, Magam, Kettai, Moolam, Revathi | Wandering, separation |

- Different groups: 1. Same group: 0, and the match is normally rejected.
Neither book gives an exception to this rule.

### 3.10 Vedha (வேதைப் பொருத்தம்): mutual affliction. **Critical**
These star pairs fail (in either direction):

| | |
|--|--|
| Aswini – Kettai | Bharani – Anusham |
| Karthigai – Visakam | Rohini – Swathi |
| Thiruvathirai – Thiruvonam | Punarpoosam – Uthiradam |
| Poosam – Pooradam | Ayilyam – Moolam |
| Magam – Revathi | Pooram – Uthirattathi |
| Uthiram – Poorattathi | Hastham – Sathayam |
| Mirugasirisham – Chithirai | Mirugasirisham – Avittam |
| Chithirai – Avittam | |

- Listed pair: 0. Otherwise: 1.

## 4. Scoring and verdict

`total = sum of the ten scores (maximum 10)`

**The five essential poruthams** (K p.146): **Dina, Gana, Yoni, Rasi, Rajju**. K says marriage can proceed when these five are present.

1. **Rajju fails:** reject.
2. **Vedha fails:** reject.
3. All five essentials score above 0: acceptable.
4. Any essential scores 0: not recommended.

The total is a secondary guide. The books set no pass mark. Also consider the checks in section 6.

## 5. Worked example
Bride: **Rohini** (Rishabam). Groom: **Hastham** (Kanni). Count = 10, rasi count = 5.

| Porutham | Reason | Score |
|--|--|--|
| Dina | 10 not in list | 0 |
| Gana | Manushya bride, Deva groom | 1 |
| Mahendra | 10 in list | 1 |
| Sthree Deergham | 10 is in 10–13 | ½ |
| Yoni | Groom female (Buffalo), bride male (Snake) | 0 |
| Rasi | 5th | ½ |
| Rasi Adhipathi | Venus and Mercury are friends | 1 |
| Vasya | Only the groom's list has the bride's sign | ½ |
| Rajju | Both Kanda | **0** |
| Vedha | Not a listed pair | 1 |
| **Total** | | **5½ / 10** |

**Verdict: rejected** on Rajju.

## 6. Checks outside the ten

### 6.1 Chevvai (Angaraka) Dosham (K pp.148–149)
- **Present** when Mars is in house 2, 4, 7, 8 or 12 from Lagna, Moon or Venus. K applies the same to other malefics.
- It matters when one chart has it and the other does not.

**No dosham if any of these holds:**
- Lagna is Kadagam or Simmam.
- Mars is in Mesham, Viruchigam or Magaram (own or exalted), or in Simmam or Kumbam.
- Mars in the 2nd in Mithunam or Kanni; 4th in Mesham or Viruchigam; 7th in Kadagam or Magaram; 8th in Dhanusu or Meenam; 12th in Rishabam or Thulam.
- Mars in the 8th or 12th in Mesham, Simmam, Viruchigam or Magaram.
- Mars in a friend's sign: Simmam, Kadagam, Dhanusu, Meenam.
- Mars joined with Jupiter or Moon.
- Mars joined with or aspected by Sun, Mercury, Jupiter, Saturn, Rahu or Ketu.
- The lord of Mars's sign is in house 1, 4, 5, 7, 9 or 10 from Lagna.

### 6.2 Dosha Samyam and chart review (K p.146)
- First judge each chart separately for longevity and dasa periods, and examine the 7th house.
- Check houses 2, 4, 7, 8, 12 from Lagna, Moon and Venus for malefics. If one chart has them, the other should too. The house and reference point need not be identical.

### 6.3 Nadi Porutham (K pp.145–146)
Bride and groom should be in **different** Nadis. Sharing the middle Nadi is especially unfavourable. Not counted in the ten.

| Nadi | Stars |
|--|--|
| First | Aswini, Thiruvathirai, Punarpoosam, Uthiram, Hastham, Kettai, Moolam, Sathayam, Poorattathi |
| Middle | Bharani, Mirugasirisham, Poosam, Pooram, Chithirai, Anusham, Pooradam, Avittam, Uthirattathi |
| Last | Karthigai, Rohini, Ayilyam, Magam, Swathi, Visakam, Uthiradam, Thiruvonam, Revathi |

### 6.4 Special stars (K pp.146–147)
- **Mirugasirisham, Magam, Swathi, Anusham:** K says that if either person has one, marriage may proceed even without checking porutham. This overrides section 4, so confirm how your family treats it.
- Traditional beliefs about the bride's star: Moolam (affects father-in-law), Ayilyam (mother-in-law), Kettai (husband's elder brother), Visakam (younger brother). K says these do not take effect when the charts are otherwise sound, and do not apply to the groom's star.

## 7. Not transcribed
K pp.149–150 has a ready-made table of compatible groom stars for each bride star. It is not copied here; use it as a cross-check.

## 8. Where the books differ, and choices made

| Topic | J says | K says | Used here |
|--|--|--|--|
| Gana: two Rakshasas | Matches | Does not match | K |
| Gana: Deva bride, Manushya groom | Matches | Madhyamam | K |
| Gana: Manushya bride, Rakshasa groom | Does not match | Says both "no" and "acceptable with other support" | K, the conditional ½ |
| Gana: Manushya bride, Deva groom | Matches | Not stated | J |
| Sthree Deergham 10–13 | Madhyamam | Does not match | **J** (exception to the K rule) |
| Rasi 3, 4, 5 | Does not match | Passable | K |
| Rasi 8, 12 | Uthamam | Unfavourable (with 12th exemptions) | K |
| Rasi 6, bride in an even sign | Madhyamam | Only the five friendly pairs | K |
| Rasi Adhipathi: friend + neutral, friend + enemy | Does not match | Uthamam, Madhyamam | K |
| Yoni gender grading | Four grades | Preference only | J |
