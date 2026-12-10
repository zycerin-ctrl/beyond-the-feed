const DAY_MS = 24 * 60 * 60 * 1000;

const SHORT_TERM_DAYS = 7;

const LONG_TERM_ACTIVE_DAYS = 14;

const LONG_TERM_MIN_SCORE = 20;

const DORMANT_DAYS = 30;


function createInterestProfile(category) {

    return {

        category: category,

        exposures: 0,
        clicks: 0,
        likes: 0,
        saves: 0,

        activeDays: [],
        lastInteraction: null,

        historicalScore: 0,
        shortTermScore: 0,
        longTermScore: 0,
        totalScore: 0,

        clickRate: 0,

        status: "Unknown"

    };

}


function classifyInterest(profile, now) {

    const isLongTerm =
        profile.activeDays.length >=
        LONG_TERM_ACTIVE_DAYS &&

        profile.historicalScore >=
        LONG_TERM_MIN_SCORE;

    if (isLongTerm) {

        const inactiveDays =
            (now - profile.lastInteraction) / DAY_MS;

        if (inactiveDays >= DORMANT_DAYS) {
            return "Dormant";
        }

        return "Long-term";

    }

    if (profile.totalScore >= 3) {
        return "Short-term";
    }

    if (profile.totalScore > 0) {
        return "Emerging";
    }

    return "Unknown";

}


function calculateInterestScores(
    videos,
    userData,
    now = Date.now()
) {

    const profiles = {};

    const countedEvents = new Set();

    const recentClicks = {};


    videos.forEach(function(video) {

        if (!profiles[video.category]) {

            profiles[video.category] =
                createInterestProfile(video.category);

            recentClicks[video.category] = 0;

        }

    });


    const events = [...userData.interactions];


    events.sort(function(a, b) {
        return b.timestamp - a.timestamp;
    });


    events.forEach(function(event) {

        const profile = profiles[event.category];

        if (!profile || event.timestamp > now) {
            return;
        }


        if (event.type === "exposure") {

            profile.exposures++;

            return;

        }


        if (
            event.type !== "click" &&
            event.type !== "like" &&
            event.type !== "save"
        ) {
            return;
        }


        if (
            event.type === "like" &&
            !userData.likedVideos.includes(event.videoId)
        ) {
            return;
        }

        if (
            event.type === "save" &&
            !userData.savedVideos.includes(event.videoId)
        ) {
            return;
        }


        const day =
            new Date(event.timestamp)
                .toISOString()
                .slice(0, 10);

        const eventKey =
            event.videoId + "_" +
            event.type + "_" +
            (event.type === "click" ? day : "current");

        if (countedEvents.has(eventKey)) {
            return;
        }

        countedEvents.add(eventKey);


        let weight = 0;

        if (event.type === "click") {

            weight = 1;
            profile.clicks++;

        } else if (event.type === "like") {

            weight = 3;
            profile.likes++;

        } else if (event.type === "save") {

            weight = 2;
            profile.saves++;

        }


        if (!profile.activeDays.includes(day)) {
            profile.activeDays.push(day);
        }


        if (
            profile.lastInteraction === null ||
            event.timestamp > profile.lastInteraction
        ) {

            profile.lastInteraction = event.timestamp;

        }


        profile.historicalScore += weight;


        const ageInDays =
            (now - event.timestamp) / DAY_MS;

        if (ageInDays < SHORT_TERM_DAYS) {

            const timeWeight =
                1 - ageInDays / SHORT_TERM_DAYS;

            profile.shortTermScore +=
                weight * timeWeight;

            if (event.type === "click") {

                recentClicks[event.category] +=
                    timeWeight;

            }

        }

    });


    Object.values(profiles).forEach(function(profile) {

        if (profile.exposures > 0) {

            profile.clickRate = Math.min(
                1,
                profile.clicks / profile.exposures
            );

        }


        const clickConfidence =
            (profile.clicks + 1) /
            (
                Math.max(
                    profile.exposures,
                    profile.clicks
                ) + 2
            );

        profile.shortTermScore -=
            recentClicks[profile.category] *
            (1 - clickConfidence);

        profile.shortTermScore =
            Math.max(0, profile.shortTermScore);


        if (
            profile.activeDays.length >=
            LONG_TERM_ACTIVE_DAYS &&

            profile.historicalScore >=
            LONG_TERM_MIN_SCORE
        ) {

            profile.longTermScore =
                Math.min(profile.historicalScore, 30);

        }


        profile.totalScore =
            profile.shortTermScore +
            profile.longTermScore;

        profile.status =
            classifyInterest(profile, now);

    });


    return profiles;

}



function isInCooldown(category, userData) {

    const endTime = userData.cooldowns[category];

    return Boolean(
        endTime && Date.now() < endTime
    );

}



function calculateSimilarity(tagsA, tagsB) {

    const uniqueA = [...new Set(tagsA)];

    const commonTags = uniqueA.filter(function(tag) {
        return tagsB.includes(tag);
    });

    const allTags = new Set([
        ...tagsA,
        ...tagsB
    ]);

    if (allTags.size === 0) {
        return 0;
    }

    return commonTags.length / allTags.size;

}


function calculateConcentration(userData) {

    const recentExposures =
        userData.interactions.filter(function(event) {

            return event.type === "exposure";

        }).slice(-20);

    if (recentExposures.length < 10) {
        return 0;
    }

    const categoryCounts = {};

    recentExposures.forEach(function(event) {

        const category = event.category;

        if (!categoryCounts[category]) {
            categoryCounts[category] = 0;
        }

        categoryCounts[category]++;

    });

    const highestCount =
        Math.max(...Object.values(categoryCounts));

    return highestCount / recentExposures.length;

}


function getEffectiveDiscoveryRatio(userData) {

    const baseRatio =
        userData.settings.discoveryRatio;

    if (
        userData.settings.controlMode === "adaptive" &&
        calculateConcentration(userData) >= 0.5
    ) {

        return Math.max(
            baseRatio,
            Math.min(baseRatio + 20, 80)
        );

    }

    return baseRatio;

}


function shuffleVideos(videos) {

    const shuffled = [...videos];

    for (let i = shuffled.length - 1; i > 0; i--) {

        const j =
            Math.floor(Math.random() * (i + 1));

        const temporary = shuffled[i];

        shuffled[i] = shuffled[j];

        shuffled[j] = temporary;

    }

    return shuffled;

}


function generateRecommendations(
    videos,
    userData,
    limit = 10
) {

    const profiles =
        calculateInterestScores(videos, userData);


    const availableVideos =
        videos.filter(function(video) {

            return !isInCooldown(
                video.category,
                userData
            );

        });


    const familiarCategories =
        Object.values(profiles)

            .filter(function(profile) {

                return profile.totalScore > 0 &&
                       profile.status !== "Dormant" &&
                       !isInCooldown(
                           profile.category,
                           userData
                       );

            })

            .sort(function(a, b) {

                return b.totalScore - a.totalScore;

            })

            .slice(0, 3)

            .map(function(profile) {

                return profile.category;

            });


    if (familiarCategories.length === 0) {

        return shuffleVideos(availableVideos)

            .slice(0, limit)

            .map(function(video) {

                return {
                    ...video,
                    recommendationType: "Initial Discovery"
                };

            });

    }


    const familiarTags = new Set();

    availableVideos.forEach(function(video) {

        if (familiarCategories.includes(video.category)) {

            video.tags.forEach(function(tag) {

                familiarTags.add(tag);

            });

        }

    });


    const familiar = [];

    const related = [];

    const distant = [];


    availableVideos.forEach(function(video) {

        if (
            familiarCategories.includes(video.category)
        ) {

            familiar.push({

                ...video,

                recommendationType: "Familiar"

            });

        } else {

            const similarity = calculateSimilarity(

                video.tags,

                Array.from(familiarTags)

            );

            if (similarity > 0) {

                related.push({

                    ...video,

                    recommendationType:
                        "Related Discovery"

                });

            } else {

                distant.push({

                    ...video,

                    recommendationType:
                        "Distant Discovery"

                });

            }

        }

    });


    const ratio =
        getEffectiveDiscoveryRatio(userData) / 100;

    const discoveryCount =
        Math.round(limit * ratio);

    const familiarCount =
        limit - discoveryCount;


    let relatedRatio = 0.8;

    if (ratio > 0.6) {

        relatedRatio = 0.4;

    } else if (ratio > 0.3) {

        relatedRatio = 0.6;

    }

    const relatedCount =
        Math.round(discoveryCount * relatedRatio);

    const distantCount =
        discoveryCount - relatedCount;


    let recommendations = [

        ...shuffleVideos(familiar)
            .slice(0, familiarCount),

        ...shuffleVideos(related)
            .slice(0, relatedCount),

        ...shuffleVideos(distant)
            .slice(0, distantCount)

    ];


    if (recommendations.length < limit) {

        const selectedIds =
            recommendations.map(function(video) {
                return video.id;
            });


        let fallbackVideos = [
            ...familiar,
            ...related,
            ...distant
        ];


        if (ratio === 0) {

            fallbackVideos = familiar;

        } else if (ratio === 1) {

            fallbackVideos = [
                ...related,
                ...distant
            ];

        }


        const remaining =
            fallbackVideos.filter(function(video) {

                return !selectedIds.includes(video.id);

            });


        recommendations = recommendations.concat(

            shuffleVideos(remaining).slice(

                0,

                limit - recommendations.length

            )

        );

    }


    return shuffleVideos(recommendations);

}
