export function patchAccuracyRating({patch}){

    patch(Character, "modifyAccuracy").after(function(modified, acc){

        // by Rafag combat Bug-4
        // This one, AI found it.... I honestly would never notice it. 
        // your bonus is unconditional. it also apply to both the enemy and you.  
        // it is not a lot, but could give your opponent 5% to 30% extra accuracy for no reason.

        if (this instanceof Player)
        {
            const exac = this.game.modifiers.getValue('WTM:accuracyRatingPer10000Evasion', ModifierQuery.EMPTY)
            if(exac)
            {const totalevmod = Math.floor(exac * Object.values(this.stats.evasion).reduce((sum, val) => sum + val, 0) / 10000) / 100; // 0.01 per 1000, so 100000
            return modified * (1+totalevmod)
            }
        }
        return modified
    });
}