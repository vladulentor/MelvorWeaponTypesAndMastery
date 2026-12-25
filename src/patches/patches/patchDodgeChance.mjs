export function patchDodgeChance({ patch }) {
    patch(Player, "computeCombatStats").before(function () {
        const dod = this.game.modifiers.getValue('WTM:dodgeChancePer10000EnemyAccuracyRating', ModifierQuery.EMPTY);
        if (dod) {
            // by Rafag combat Bug-4
            // who is this.target.id? here it is undefined...
            // maybe you meant this.target.monster.id?
            // but this returns the class id, like all vampires have the same class id, and will only update if you change the monster you are fighting...
            // If you change gear, the recalculation will happen, but the target is the same and the buff lost
            
            // so, it is undef !== undef, and you never go inside the loop to define the this.targetForDodge also
            // This "if" is a optimization that is not required... and it is causing a lot of issues...
            //if (this.target.id !== this.targetForDodge) {
                this.targetForDodge = this.target.id
                game.modifiers.removeModifiers('ExtraDodgeForEnemyAccuracy')
                const extradodgechance = Math.floor(this.target.stats._accuracy * dod / 10) / 1000;
                const dodge = new ModifierValue(
                    game.modifierRegistry.getObjectByID('melvorD:dodgeChance'),
                    extradodgechance,
                    {}
                );
                game.modifiers.addModifiers('ExtraDodgeForEnemyAccuracy', [dodge], 1, 1);
            //}
        }
    });
}