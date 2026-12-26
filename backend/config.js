/* =========================================================
   PULSE BACKEND - CONFIGURATION
   Every tunable number lives here, so nothing is hidden inside the logic.
========================================================= */

export const CONFIG = Object.freeze({

    apiPrefix: "/api/v1",

    // Requests with a bigger JSON body are rejected
    maxBodyBytes: 16 * 1024,

    session: {
        ttlDays: 30,
        // last_activity is written at most this often (saves D1 writes)
        touchEverySeconds: 600
    },

    password: {
        minLength: 10,
        maxLength: 128,

        /*
           PBKDF2-SHA256 through Web Crypto.
           100,000 is the highest value the Workers runtime accepts.
           It can be lowered with the PBKDF2_ITERATIONS variable if the
           Free plan's 10 ms CPU limit is exceeded (see backend/README.md).
        */
        iterations: 100000,
        runtimeMaxIterations: 100000
    },

    username: {
        minLength: 3,
        maxLength: 20
    },

    verification: {
        codeLength: 6,
        ttlSeconds: 10 * 60,
        maxAttempts: 5,
        resendCooldownSeconds: 60
    },

    // An account that never verified its email is deleted after this time
    pendingAccountTtlHours: 24,

    pagination: {
        defaultLimit: 25,
        maxLimit: 100
    },

    cache: {
        publicLeaderboardSeconds: 60,
        gameListSeconds: 300
    },

    /*
       Global ranking: players earn points for their RANK in each game,
       never from raw scores (the games have different scales).
       Rank 1..10 use the table, then the points drop by `tailStep`
       per rank until `minPoints`. Beyond that: 0 points.
    */
    ranking: {
        pointsTable: [100, 80, 65, 55, 48, 42, 37, 33, 30, 27],
        tailStep: 1,
        minPoints: 1,
        // The global table is rebuilt at most this often
        recomputeMinIntervalSeconds: 300
    },

    rateLimits: {
        registerPerIp: { limit: 8, windowSeconds: 3600 },
        registerPerEmail: { limit: 5, windowSeconds: 3600 },
        verifyPerIp: { limit: 30, windowSeconds: 900 },
        resendPerIp: { limit: 10, windowSeconds: 3600 },
        resendPerEmail: { limit: 5, windowSeconds: 3600 },
        loginFailPerIp: { limit: 15, windowSeconds: 900 },
        loginFailPerIdentifier: { limit: 5, windowSeconds: 900 },
        forgotPerIp: { limit: 10, windowSeconds: 3600 },
        forgotPerEmail: { limit: 3, windowSeconds: 3600 },
        resetPerIp: { limit: 20, windowSeconds: 900 },
        passwordChangePerUser: { limit: 10, windowSeconds: 3600 },
        profileUpdatePerUser: { limit: 20, windowSeconds: 3600 },
        gameStartPerUser: { limit: 120, windowSeconds: 3600 },
        scorePerUser: { limit: 120, windowSeconds: 3600 }
    },

    // Avatars are chosen from this list (uploads would need paid storage)
    avatarPresets: ["pulse", "wolf", "ghost", "neo", "orbit", "nova", "cipher", "ember"]
});
