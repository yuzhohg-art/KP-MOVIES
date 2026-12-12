import type { Language, MovieCountry, MovieGenre } from '../types';

export interface TranslationDictionary {
  brand: string;
  nav: {
    home: string;
    movies: string;
    topRated: string;
    favorites: string;
    continueWatching: string;
    continueShort: string;
    admin: string;
    adminShort: string;
    tapToSignIn: string;
    languageLabel: string;
  };
  auth: {
    signInGoogle: string;
    signOut: string;
    signingIn: string;
    roleSuperAdmin: string;
    roleAdmin: string;
    roleUser: string;
    statusActive: string;
    statusSuspended: string;
    suspendedTitle: string;
    suspendedBody: string;
    deletedTitle: string;
    deletedBody: string;
    signInRequiredTitle: string;
    signInRequiredBody: string;
    authErrorDefault: string;
  };
  onboarding: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    continueWithGoogle: string;
    googleRequiredNote: string;
    theaterCaption: string;
    pauseReel: string;
    playReel: string;
    stepLabel: string;
    next: string;
    back: string;
    finish: string;
    finishing: string;
    greetingPrefix: string;
    q1Title: string;
    q1Subtitle: string;
    q2Title: string;
    q2Subtitle: string;
    q3Title: string;
    q3Subtitle: string;
    yourNameLabel: string;
    themeAccentLabel: string;
    selectHint: string;
    skip: string;
  };
  profile: {
    editProfile: string;
    modalTitle: string;
    modalSubtitle: string;
    livePreview: string;
    displayName: string;
    displayNamePlaceholder: string;
    bioLabel: string;
    bioPlaceholder: string;
    avatarLabel: string;
    changeAvatar: string;
    resetGoogleAvatar: string;
    bannerLabel: string;
    uploadBanner: string;
    removeBanner: string;
    accentColorLabel: string;
    saveProfile: string;
    savingProfile: string;
    saveSuccess: string;
    saveError: string;
    uploadingMedia: string;
    nameRequiredError: string;
    tastesTitle: string;
    favoriteCountriesLabel: string;
    favoriteGenresLabel: string;
  };
  hero: {
    featuredLabel: string;
    watchMovie: string;
    moreInfo: string;
    addFavorite: string;
    favorited: string;
    viewsLabel: string;
  };
  catalog: {
    trendingTitle: string;
    latestReleasesTitle: string;
    popularTitle: string;
    indianTitle: string;
    americanTitle: string;
    koreanTitle: string;
    recommendedTitle: string;
    recentlyAddedTitle: string;
    continueWatchingTitle: string;
    continueWatchingSubtitle: string;
    allMoviesTitle: string;
    topRatedTitle: string;
    resumeAt: string;
    restartAction: string;
    removeProgress: string;
    searchPlaceholder: string;
    enterMovieName: string;
    allCountries: string;
    allGenres: string;
    clearFilters: string;
    sortNewest: string;
    sortTopRated: string;
    sortMostViewed: string;
    sortYear: string;
    emptyTitle: string;
    emptyBody: string;
    noAdminMoviesTitle: string;
    noAdminMoviesBody: string;
    uploadFirstMovieBtn: string;
    noFavoritesTitle: string;
    noFavoritesBody: string;
    noContinueTitle: string;
    noContinueBody: string;
    browseMovies: string;
    resultsCount: string;
    completedHistoryTitle: string;
    clearHistory: string;
    watchAgain: string;
    addFavoriteBtn: string;
    removeFavoriteBtn: string;
  };
  countries: Record<MovieCountry, string>;
  genres: Record<MovieGenre, string>;
  player: {
    backToMovies: string;
    watchMovie: string;
    resumeMovie: string;
    restartMovie: string;
    myList: string;
    addRating: string;
    yourRating: string;
    communityRating: string;
    usersCount: string;
    views: string;
    countryLabel: string;
    genreLabel: string;
    releaseYear: string;
    languageLabel: string;
    durationLabel: string;
    moreLikeThis: string;
    commentsTitle: string;
    commentPlaceholder: string;
    replyPlaceholder: string;
    postComment: string;
    postReply: string;
    reply: string;
    cancel: string;
    like: string;
    liked: string;
    report: string;
    reported: string;
    signInToComment: string;
    signInToWatchNote: string;
    deleteComment: string;
    noComments: string;
    play: string;
    pause: string;
    rewind10: string;
    forward10: string;
    mute: string;
    unmute: string;
    volume: string;
    speed: string;
    quality: string;
    qualityAuto: string;
    subtitles: string;
    subtitlesOff: string;
    lock: string;
    unlock: string;
    pip: string;
    fullscreen: string;
    exitFullscreen: string;
    fillScreen: string;
    fitScreen: string;
    sizeLabel: string;
    sizeFill: string;
    sizeFit: string;
    sizeStretch: string;
    sizeZoom: string;
    size16x9: string;
    size4x3: string;
    size21x9: string;
    resumedFrom: string;
    share: string;
    copiedLink: string;
    buffering: string;
    streamError: string;
    retryStream: string;
    swipeSeekHint: string;
    swipeVolumeHint: string;
    theaterMode: string;
    exitTheaterMode: string;
    screenLocked: string;
    errorNetwork: string;
    errorFormat: string;
    errorNotFound: string;
    errorAborted: string;
    quality144p: string;
    quality240p: string;
    quality360p: string;
    quality480p: string;
    quality720p: string;
    quality1080p: string;
    quality1440p: string;
    quality2160p: string;
    upNextLabel: string;
    playingIn: string;
    playNextNow: string;
    shortcutsTitle: string;
    shortcutPlayPause: string;
    shortcutSeek: string;
    shortcutFullscreen: string;
    shortcutMute: string;
    shortcutBack: string;
  };
  admin: {
    title: string;
    subtitle: string;
    accessDeniedTitle: string;
    accessDeniedBody: string;
    backHome: string;
    refreshBtn: string;
    refreshingBtn: string;
    tabs: {
      overview: string;
      users: string;
      movies: string;
      moderation: string;
      analytics: string;
    };
    kpis: {
      totalUsers: string;
      activeUsers: string;
      blockedUsers: string;
      totalMovies: string;
      publishedMovies: string;
      totalViews: string;
      newToday: string;
      newMonth: string;
    };
    charts: {
      activityTitle: string;
      activitySubtitle: string;
      topMoviesTitle: string;
      topMoviesSubtitle: string;
      days7: string;
      days30: string;
      registrations: string;
      logins: string;
      watches: string;
    };
    users: {
      title: string;
      searchPlaceholder: string;
      filterRole: string;
      filterStatus: string;
      allRoles: string;
      allStatuses: string;
      colUser: string;
      colEmail: string;
      colRegistered: string;
      colStatus: string;
      colRole: string;
      colLastActive: string;
      colActions: string;
      viewProfile: string;
      promoteAdmin: string;
      demoteUser: string;
      suspendUser: string;
      reactivateUser: string;
      deleteUser: string;
      superAdminLocked: string;
      adminReadOnlyNote: string;
      noUsersFound: string;
      profileModalTitle: string;
      close: string;
      deletedAccountsTitle: string;
      deletedAccountsSubtitle: string;
      deletedAccountsEmpty: string;
      restoreAccess: string;
      banUser: string;
      actionSuccess: string;
      actionError: string;
    };
    confirm: {
      cancel: string;
      confirm: string;
      promoteTitle: string;
      promoteBody: string;
      demoteTitle: string;
      demoteBody: string;
      suspendTitle: string;
      suspendBody: string;
      reactivateTitle: string;
      reactivateBody: string;
      deleteTitle: string;
      deleteBody: string;
      restoreAccessTitle: string;
      restoreAccessBody: string;
      deleteMovieTitle: string;
      deleteMovieBody: string;
    };
    movieAdmin: {
      studioTitle: string;
      studioSubtitle: string;
      uploadNewMovie: string;
      editMovie: string;
      searchMovies: string;
      allPublishedStates: string;
      movieTitle: string;
      movieTitleSo: string;
      description: string;
      descriptionSo: string;
      country: string;
      genre: string;
      releaseYear: string;
      languageOptional: string;
      durationLabel: string;
      coverImage: string;
      uploadCoverBtn: string;
      coverPreviewLabel: string;
      videoFileTitle: string;
      videoFileHint: string;
      chooseVideoBtn: string;
      replaceVideoBtn: string;
      videoUrlLabel: string;
      videoPreviewLabel: string;
      subtitleFileTitle: string;
      uploadSubtitleBtn: string;
      subtitleUrlLabel: string;
      subtitleLanguageLabel: string;
      clearSubtitle: string;
      featured: string;
      publishedLabel: string;
      publishedStatus: string;
      draftStatus: string;
      publishAction: string;
      unpublishAction: string;
      saveMovie: string;
      pauseUpload: string;
      resumeUpload: string;
      cancelUpload: string;
      uploadingLabel: string;
      uploadPausedLabel: string;
      uploadComplete: string;
      delete: string;
      edit: string;
      noMoviesUploaded: string;
      saveSuccess: string;
      saveError: string;
      missingMediaError: string;
      optionalBilingualToggle: string;
      processingVideoLabel: string;
      multiQualityTitle: string;
      multiQualityHint: string;
      storagePermanentCloud: string;
      storageHybridTitle: string;
      storageHybridBody: string;
      recheckStorageBtn: string;
      openFirebaseStorageBtn: string;
      copyStorageRulesBtn: string;
      copiedStorageRulesBtn: string;
      badgePermanent: string;
      badgeTemporary: string;
    };
    moderation: {
      title: string;
      subtitle: string;
      hide: string;
      restore: string;
      delete: string;
      visible: string;
      hidden: string;
      reportsLabel: string;
      noComments: string;
      filterAll: string;
      filterReported: string;
      filterHidden: string;
      searchComments: string;
      confirmDeleteTitle: string;
      confirmDeleteBody: string;
    };
    analytics: {
      title: string;
      subtitle: string;
      recentlyActive: string;
      mostWatchedMovies: string;
      recentEvents: string;
      eventRegister: string;
      eventLogin: string;
      eventWatch: string;
      eventRate: string;
      eventComment: string;
      eventRoleChange: string;
      eventStatusChange: string;
      eventAccountDeleted: string;
      eventAccountRestored: string;
      dailySummary: string;
      monthlySummary: string;
      privacyNotice: string;
    };
  };
  network: {
    offlineNotice: string;
    backOnlineNotice: string;
  };
  footer: {
    rights: string;
    tagline: string;
  };
}

export const translations: Record<Language, TranslationDictionary> = {
  en: {
    brand: 'KP Movies',
    nav: {
      home: 'Home',
      movies: 'Movies',
      topRated: 'Top Rated',
      favorites: 'My List',
      continueWatching: 'Continue Watching',
      continueShort: 'Continue',
      admin: 'Admin Dashboard',
      adminShort: 'Admin',
      tapToSignIn: 'Tap here to sign in',
      languageLabel: 'Language',
    },
    auth: {
      signInGoogle: 'Sign in with Google',
      signOut: 'Sign Out',
      signingIn: 'Signing in...',
      roleSuperAdmin: 'Super Admin',
      roleAdmin: 'Admin',
      roleUser: 'Normal User',
      statusActive: 'Active',
      statusSuspended: 'Suspended',
      suspendedTitle: 'Account Suspended',
      suspendedBody:
        'Your KP Movies account has been suspended by the Super Administrator. Streaming, commenting, and profile actions are currently disabled.',
      deletedTitle: 'Account Permanently Deleted',
      deletedBody:
        'This Google account was permanently removed from KP Movies by the Super Administrator and cannot re-register automatically.',
      signInRequiredTitle: 'Sign in with Google to continue',
      signInRequiredBody:
        'Authenticate with your Gmail account to watch movies, rate titles, save favorites, and join discussions.',
      authErrorDefault: 'Could not complete Google Sign-In. Please try again.',
    },
    onboarding: {
      welcomeTitle: 'Cinema, tailored to you.',
      welcomeSubtitle:
        'Sign in with Google to create your personal theater pass, stream seamlessly in HD & 4K, and sync your watchlist across devices.',
      continueWithGoogle: 'Continue with Google',
      googleRequiredNote: 'Google account required before entering KP Movies',
      theaterCaption: 'KP Cinema Experience',
      pauseReel: 'Pause reel',
      playReel: 'Play reel',
      stepLabel: 'Step',
      next: 'Continue',
      back: 'Back',
      finish: 'Enter KP Movies',
      finishing: 'Setting up your theater...',
      greetingPrefix: 'Welcome',
      q1Title: 'Which language feels like home?',
      q1Subtitle: 'You can switch between Somali and English anytime.',
      q2Title: 'Which film regions do you watch most?',
      q2Subtitle: 'Choose your favorites so your feed opens with what you love.',
      q3Title: 'What genres excite you & what should we call you?',
      q3Subtitle: 'Pick your favorite movie genres and confirm your profile name.',
      yourNameLabel: 'Display Name',
      themeAccentLabel: 'Profile Accent',
      selectHint: 'Pick one or more',
      skip: 'Skip for now',
    },
    profile: {
      editProfile: 'Edit Profile',
      modalTitle: 'Customize Your Profile',
      modalSubtitle: 'Personalize your banner background, profile picture, display name, and bio.',
      livePreview: 'Live Profile Preview',
      displayName: 'Display Name',
      displayNamePlaceholder: 'Enter your display name...',
      bioLabel: 'About Me (Optional)',
      bioPlaceholder: 'Movie lover, Sci-Fi fan, or your favorite quote...',
      avatarLabel: 'Profile Picture',
      changeAvatar: 'Change Picture',
      resetGoogleAvatar: 'Use Google Photo',
      bannerLabel: 'Background Banner',
      uploadBanner: 'Upload Banner',
      removeBanner: 'Remove Banner',
      accentColorLabel: 'Banner Color',
      saveProfile: 'Save Profile',
      savingProfile: 'Saving...',
      saveSuccess: 'Your profile has been updated!',
      saveError: 'Could not save your profile changes. Please try again.',
      uploadingMedia: 'Uploading image...',
      nameRequiredError: 'Please enter a display name.',
      tastesTitle: 'Movie Recommendations & Preferences',
      favoriteCountriesLabel: 'Preferred Film Regions',
      favoriteGenresLabel: 'Favorite Genres',
    },
    hero: {
      featuredLabel: 'Featured Film',
      watchMovie: 'Watch Movie',
      moreInfo: 'More Info',
      addFavorite: 'My List',
      favorited: 'In My List',
      viewsLabel: 'Views',
    },
    catalog: {
      trendingTitle: 'Trending Movies',
      latestReleasesTitle: 'Latest Releases',
      popularTitle: 'Popular Movies',
      indianTitle: 'Indian Movies',
      americanTitle: 'American Movies',
      koreanTitle: 'Korean Movies',
      recommendedTitle: 'Recommended for You',
      recentlyAddedTitle: 'Recently Added',
      continueWatchingTitle: 'Continue Watching',
      continueWatchingSubtitle: 'Pick up right where you left off on any device.',
      allMoviesTitle: 'All Movies',
      topRatedTitle: 'Top Rated Movies',
      resumeAt: 'Resume',
      restartAction: 'Restart',
      removeProgress: 'Remove',
      searchPlaceholder: 'Search movies by title, country, or genre...',
      enterMovieName: 'Search movie title, genre, or country...',
      allCountries: 'All Countries',
      allGenres: 'All Genres',
      clearFilters: 'Clear Filters',
      sortNewest: 'Recently Added',
      sortTopRated: 'Top Rated',
      sortMostViewed: 'Most Viewed',
      sortYear: 'Release Year',
      emptyTitle: 'No movies match your filters',
      emptyBody: 'Try another title or reset your country and genre filters.',
      noAdminMoviesTitle: 'No Movies Uploaded Yet',
      noAdminMoviesBody:
        'Movies uploaded and published by authorized administrators will appear here.',
      uploadFirstMovieBtn: 'Open Admin Movie Studio',
      noFavoritesTitle: 'Your List is Empty',
      noFavoritesBody: 'Save movies to My List to find and watch them anytime.',
      noContinueTitle: 'No Recent Watch History',
      noContinueBody: 'Movies you start watching will appear here so you can resume effortlessly.',
      browseMovies: 'Browse Movies',
      resultsCount: 'movies',
      completedHistoryTitle: 'Watched History',
      clearHistory: 'Clear History',
      watchAgain: 'Watch Again',
      addFavoriteBtn: 'Add to My List',
      removeFavoriteBtn: 'Remove from My List',
    },
    countries: {
      Indian: 'Indian',
      American: 'American',
      Korean: 'Korean',
      Japanese: 'Japanese',
      Chinese: 'Chinese',
      Turkish: 'Turkish',
      Other: 'Other',
    },
    genres: {
      Action: 'Action',
      Romance: 'Romance',
      Comedy: 'Comedy',
      Horror: 'Horror',
      Adventure: 'Adventure',
      Drama: 'Drama',
      'Sci-Fi': 'Sci-Fi',
      Other: 'Other',
    },
    player: {
      backToMovies: 'Back to Movies',
      watchMovie: 'Watch Movie',
      resumeMovie: 'Resume Movie',
      restartMovie: 'Watch from Start',
      myList: 'My List',
      addRating: 'Rate Movie',
      yourRating: 'Your Rating',
      communityRating: 'Rating',
      usersCount: 'ratings',
      views: 'views',
      countryLabel: 'Country',
      genreLabel: 'Genre',
      releaseYear: 'Release Year',
      languageLabel: 'Language',
      durationLabel: 'Runtime',
      moreLikeThis: 'More Like This',
      commentsTitle: 'Viewer Reviews & Comments',
      commentPlaceholder: 'Share your thoughts on this movie...',
      replyPlaceholder: 'Write a reply...',
      postComment: 'Post Comment',
      postReply: 'Reply',
      reply: 'Reply',
      cancel: 'Cancel',
      like: 'Like',
      liked: 'Liked',
      report: 'Report',
      reported: 'Reported',
      signInToComment: 'Sign in with Google to comment, reply, like, or rate.',
      signInToWatchNote:
        'Sign in with Google to save your playback position, rate movies, and add titles to My List.',
      deleteComment: 'Delete',
      noComments: 'No comments yet. Be the first to review this movie.',
      play: 'Play',
      pause: 'Pause',
      rewind10: 'Rewind 10s',
      forward10: 'Forward 10s',
      mute: 'Mute',
      unmute: 'Unmute',
      volume: 'Volume',
      speed: 'Speed',
      quality: 'Quality',
      qualityAuto: 'Auto',
      subtitles: 'Subtitles',
      subtitlesOff: 'Off',
      lock: 'Lock',
      unlock: 'Unlock',
      pip: 'Picture-in-Picture',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit Fullscreen',
      fillScreen: 'Fill Screen',
      fitScreen: 'Fit Video',
      sizeLabel: 'Screen Size',
      sizeFill: 'Fill Screen',
      sizeFit: 'Original Fit',
      sizeStretch: 'Stretch Full',
      sizeZoom: 'Cinema Zoom',
      size16x9: '16:9 Widescreen',
      size4x3: '4:3 Classic',
      size21x9: '21:9 Ultrawide',
      resumedFrom: 'Resumed from',
      share: 'Share',
      copiedLink: 'Link Copied',
      buffering: 'Buffering stream...',
      streamError: 'Unable to play this video stream.',
      retryStream: 'Retry Stream',
      swipeSeekHint: 'Seek',
      swipeVolumeHint: 'Volume',
      theaterMode: 'Theater Mode',
      exitTheaterMode: 'Default View',
      screenLocked: 'Screen Locked — Tap to Unlock',
      errorNetwork: 'Network error interrupted playback. Check your connection and retry.',
      errorFormat: 'This video format or codec is not supported by your browser. Try MP4 or HLS.',
      errorNotFound: 'This video file was not found on the server (temporary server files reset on restart). Re-upload the movie in Admin Studio.',
      errorAborted: 'Video loading was interrupted before completion.',
      quality144p: '144p',
      quality240p: '240p',
      quality360p: '360p',
      quality480p: '480p',
      quality720p: '720p HD',
      quality1080p: '1080p Full HD',
      quality1440p: '1440p 2K',
      quality2160p: '2160p 4K',
      upNextLabel: 'Up Next',
      playingIn: 'Starting in',
      playNextNow: 'Play Next',
      shortcutsTitle: 'Keyboard Shortcuts',
      shortcutPlayPause: 'Play / Pause',
      shortcutSeek: 'Rewind / Forward 10s',
      shortcutFullscreen: 'Toggle Fullscreen',
      shortcutMute: 'Mute / Unmute',
      shortcutBack: 'Close / Exit',
    },
    admin: {
      title: 'Super Admin & Movie Studio',
      subtitle: 'Upload feature movies, manage user accounts, and monitor streaming activity on KP Movies.',
      accessDeniedTitle: 'Restricted Administrator Area',
      accessDeniedBody:
        'Only authorized KP Movies administrators can access this console. Your account role does not include administrative permissions.',
      backHome: 'Return to KP Movies',
      refreshBtn: 'Refresh',
      refreshingBtn: 'Refreshing...',
      tabs: {
        overview: 'Overview',
        users: 'User Management',
        movies: 'Movies Upload & Library',
        moderation: 'Comments',
        analytics: 'Activity Monitor',
      },
      kpis: {
        totalUsers: 'Total Registered Users',
        activeUsers: 'Active Users',
        blockedUsers: 'Blocked Users',
        totalMovies: 'Total Movies',
        publishedMovies: 'Published Movies',
        totalViews: 'Total Movie Views',
        newToday: 'New Users Today',
        newMonth: 'New Users This Month',
      },
      charts: {
        activityTitle: 'Platform Activity Timeline',
        activitySubtitle: 'Recorded registrations, logins, and movie streams over time',
        topMoviesTitle: 'Most Watched Movies',
        topMoviesSubtitle: 'Cumulative playback views per movie',
        days7: '7 Days',
        days30: '30 Days',
        registrations: 'Registrations',
        logins: 'Logins',
        watches: 'Movie Views',
      },
      users: {
        title: 'Registered Accounts Directory',
        searchPlaceholder: 'Search by full name or Gmail...',
        filterRole: 'Role',
        filterStatus: 'Status',
        allRoles: 'All Roles',
        allStatuses: 'All Statuses',
        colUser: 'User',
        colEmail: 'Gmail Address',
        colRegistered: 'Registered',
        colStatus: 'Status',
        colRole: 'Role',
        colLastActive: 'Last Active',
        colActions: 'Actions',
        viewProfile: 'View Profile',
        promoteAdmin: 'Promote to Admin',
        demoteUser: 'Demote to User',
        suspendUser: 'Suspend',
        reactivateUser: 'Reactivate',
        deleteUser: 'Delete',
        superAdminLocked: 'Protected Owner',
        adminReadOnlyNote:
          'You are signed in as Admin. Only the Super Admin can promote/demote roles, ban users, or permanently delete accounts.',
        noUsersFound: 'No user accounts match the current search or filters.',
        profileModalTitle: 'User Account Profile',
        close: 'Close',
        deletedAccountsTitle: 'Removed / Blocked Accounts Archive',
        deletedAccountsSubtitle:
          'Users removed by the Super Admin cannot sign in until access is restored here.',
        deletedAccountsEmpty: 'No permanently removed accounts on record.',
        restoreAccess: 'Restore Access',
        banUser: 'Ban User',
        actionSuccess: 'User update completed.',
        actionError: 'Could not update user account. Please try again.',
      },
      confirm: {
        cancel: 'Cancel',
        confirm: 'Confirm Action',
        promoteTitle: 'Promote User to Admin',
        promoteBody:
          'Grant this user Admin permissions to upload movies and moderate comments? They cannot modify the Super Admin or manage roles.',
        demoteTitle: 'Demote Admin to Normal User',
        demoteBody: 'Revoke Admin privileges and restore this account to Normal User status?',
        suspendTitle: 'Ban / Suspend User Account',
        suspendBody:
          'Ban this user? They will immediately lose access to streaming actions, ratings, comments, and favorites until restored.',
        reactivateTitle: 'Restore User Account',
        reactivateBody: 'Restore active status for this user account?',
        deleteTitle: 'Permanently Delete User Account',
        deleteBody:
          'Remove this user profile and block automatic re-registration? You can still restore their access later from the archive below.',
        restoreAccessTitle: 'Restore Deleted Account Access',
        restoreAccessBody:
          'Remove the sign-in block for this Gmail account so the user can sign in again?',
        deleteMovieTitle: 'Delete Movie',
        deleteMovieBody:
          'Permanently delete this movie, its poster, video file, and subtitle file from Firestore and Firebase Storage?',
      },
      movieAdmin: {
        studioTitle: 'Movie Upload & Catalog Manager',
        studioSubtitle:
          'Upload complete feature movies up to 3+ hours directly from phone or desktop into Firebase Storage.',
        uploadNewMovie: 'Upload New Movie',
        editMovie: 'Edit Movie',
        searchMovies: 'Search uploaded movies...',
        allPublishedStates: 'All Statuses',
        movieTitle: 'Movie Title',
        movieTitleSo: 'Movie Title (Somali - Optional)',
        description: 'Movie Description',
        descriptionSo: 'Movie Description (Somali - Optional)',
        country: 'Movie Country',
        genre: 'Genre',
        releaseYear: 'Release Year',
        languageOptional: 'Spoken Language (Optional, e.g. Hindi, English, Somali)',
        durationLabel: 'Runtime (Auto-detected on video upload)',
        coverImage: 'Movie Cover Image',
        uploadCoverBtn: 'Upload Poster / Cover',
        coverPreviewLabel: 'Cover Preview',
        videoFileTitle: 'Movie Video File (Up to 3 GB · Permanent)',
        videoFileHint:
          'Files up to 3 GB save permanently to Cloud Firebase Storage with pause/resume support.',
        chooseVideoBtn: 'Choose Movie Video',
        replaceVideoBtn: 'Replace Video File',
        videoUrlLabel: 'Or paste direct MP4 / HLS (.m3u8) stream URL',
        videoPreviewLabel: 'Live Movie Preview Before Publishing',
        subtitleFileTitle: 'Optional Subtitle File (.vtt or .srt)',
        uploadSubtitleBtn: 'Upload Subtitle (.vtt / .srt)',
        subtitleUrlLabel: 'Or paste subtitle file URL',
        subtitleLanguageLabel: 'Subtitle Label (e.g. English, Somali)',
        clearSubtitle: 'Remove Subtitle',
        featured: 'Feature on Homepage Hero Banner',
        publishedLabel: 'Publish immediately on KP Movies',
        publishedStatus: 'Published',
        draftStatus: 'Unpublished Draft',
        publishAction: 'Publish',
        unpublishAction: 'Unpublish',
        saveMovie: 'Save Movie',
        pauseUpload: 'Pause',
        resumeUpload: 'Resume',
        cancelUpload: 'Cancel',
        uploadingLabel: 'Uploading',
        uploadPausedLabel: 'Paused',
        uploadComplete: 'Upload complete — ready to preview and save.',
        delete: 'Delete',
        edit: 'Edit',
        noMoviesUploaded: 'No movies uploaded yet. Click "Upload New Movie" to add your first film.',
        saveSuccess: 'Movie saved to KP Movies.',
        saveError: 'Failed to save movie. Please check your inputs and permissions.',
        missingMediaError: 'Please upload a cover image and a movie video file (or valid stream URL) before saving.',
        optionalBilingualToggle: 'Add optional Somali title & description',
        processingVideoLabel: 'Optimizing video for web streaming...',
        multiQualityTitle: 'Multi-Quality Streams (Optional)',
        multiQualityHint: 'Attach optional 144p–4K streams or use an adaptive HLS (.m3u8) / DASH (.mpd) URL above.',
        storagePermanentCloud: 'Permanent Cloud Firebase Storage is active (Videos up to 3 GB supported).',
        storageHybridTitle: 'Activate Cloud Firebase Storage (Up to 3 GB Permanent)',
        storageHybridBody: 'Videos <= 22 MB, posters, subtitles, and profiles already save permanently in Firestore. To store full movies up to 3 GB permanently in Cloud Firebase Storage, open Storage in Firebase Console, click Get Started, and paste the Storage Rules.',
        recheckStorageBtn: 'Re-check Storage',
        openFirebaseStorageBtn: 'Enable Firebase Storage',
        copyStorageRulesBtn: 'Copy Storage Rules',
        copiedStorageRulesBtn: 'Rules Copied',
        badgePermanent: 'Permanent',
        badgeTemporary: 'Temporary (Re-upload)',
      },
      moderation: {
        title: 'Comment Moderation Queue',
        subtitle: 'Hide inappropriate or reported comments, or permanently remove policy violations.',
        hide: 'Hide',
        restore: 'Restore',
        delete: 'Delete',
        visible: 'Visible',
        hidden: 'Hidden',
        reportsLabel: 'reports',
        noComments: 'No comments recorded yet.',
        filterAll: 'All Comments',
        filterReported: 'Reported',
        filterHidden: 'Hidden',
        searchComments: 'Search comments, users, or movies...',
        confirmDeleteTitle: 'Delete Comment Permanently',
        confirmDeleteBody: 'Remove this viewer comment permanently? This cannot be undone.',
      },
      analytics: {
        title: 'User Activity & Streaming Analytics',
        subtitle: 'Accurate metrics derived from recorded registration, login, and viewing events.',
        recentlyActive: 'Recently Active Users',
        mostWatchedMovies: 'Most Watched Movies',
        recentEvents: 'Recorded Event Stream',
        eventRegister: 'Account Registered',
        eventLogin: 'Google Sign-In',
        eventWatch: 'Movie Watched',
        eventRate: 'Movie Rated',
        eventComment: 'Comment Posted',
        eventRoleChange: 'Role Updated',
        eventStatusChange: 'Status Changed',
        eventAccountDeleted: 'Account Deleted',
        eventAccountRestored: 'Access Restored',
        dailySummary: 'Today Activity',
        monthlySummary: '30-Day Activity',
        privacyNotice:
          'Privacy safeguard: Only essential event timestamps and movie references are recorded.',
      },
    },
    network: {
      offlineNotice: 'You are offline. Streaming and syncing will resume automatically once connected.',
      backOnlineNotice: 'Back online — synced with KP Movies.',
    },
    footer: {
      rights: 'KP Movies. All rights reserved.',
      tagline: 'Cinematic Movie Streaming Platform.',
    },
  },
  so: {
    brand: 'KP Movies',
    nav: {
      home: 'Bogga Hore',
      movies: 'Filimada',
      topRated: 'Ugu Sarreeya',
      favorites: 'Liiskayga',
      continueWatching: 'Sii Wad Daawashada',
      continueShort: 'Sii Wad',
      admin: 'Maamulka Sare',
      adminShort: 'Maamul',
      tapToSignIn: 'Riix halkaan si aad u gasho',
      languageLabel: 'Luqadda',
    },
    auth: {
      signInGoogle: 'Ku gal Google',
      signOut: 'Ka bax',
      signingIn: 'Waa la galayaa...',
      roleSuperAdmin: 'Maamulaha Guud',
      roleAdmin: 'Maamule',
      roleUser: 'Isticmaale Caadi ah',
      statusActive: 'Shaqeynaya',
      statusSuspended: 'La hakiyay',
      suspendedTitle: 'Akoonkaaga waa la hakiyay',
      suspendedBody:
        'Akoonkaaga KP Movies waxaa hakiyay Maamulaha Guud. Daawashada, faallooyinka, qiimeynta, iyo xulashada waa la xiray.',
      deletedTitle: 'Akoonka si joogto ah ayaa loo tirtiray',
      deletedBody:
        'Akoonkan Google waxaa si joogto ah uga saaray KP Movies Maamulaha Guud mana dib u isdiiwaangelin karo si otomaatig ah.',
      signInRequiredTitle: 'Ku gal akoonkaaga Google si aad u sii waddo',
      signInRequiredBody:
        'Ku gal Gmail-kaaga si aad u daawato filimada, u qiimeyso, u keydiso liiskaaga, ugana qaybgasho doodaha.',
      authErrorDefault: 'Laguma guuleysan gelitaanka Google. Fadlan mar kale isku day.',
    },
    onboarding: {
      welcomeTitle: 'Shaneemo casri ah oo kuu gaar ah.',
      welcomeSubtitle:
        'Ku bilow akoonkaaga Google si aad u furato KP Movies, u daawato filimo tayo sare leh (HD & 4K), una keydsato liiskaaga.',
      continueWithGoogle: 'Ku gal Akoonkaaga Google',
      googleRequiredNote: 'Akoon Google ah ayaa lagama maarmaan ah ka hor intaadan gudaha u gelin',
      theaterCaption: 'Muuqaalka Soo Dhawaynta KP',
      pauseReel: 'Haki muuqaalka',
      playReel: 'Daar muuqaalka',
      stepLabel: 'Tallaabada',
      next: 'Sii Wad',
      back: 'Dib u laabo',
      finish: 'Gudaha u gal KP Movies',
      finishing: 'Waxaa la diyaarinayaa tiyaatarkaaga...',
      greetingPrefix: 'Ku soo dhawoow',
      q1Title: 'Luqaddee ayaad ka doorbidaysaa?',
      q1Subtitle: 'Hadhow mar kasta ayaad u beddeli kartaa Soomaali ama English.',
      q2Title: 'Filimada dalalkee ayaad ugu jeceshahay?',
      q2Subtitle: 'Dooro kuwo aad xiisayso si aan kuugu soo hor marinno.',
      q3Title: 'Noocyadee xiisaysaa, magacee baad dooratay?',
      q3Subtitle: 'Dooro noocyada filimada aad jeceshahay oo xaqiiji magacaaga.',
      yourNameLabel: 'Magacaaga Muuqda',
      themeAccentLabel: 'Midabka Profile-ka',
      selectHint: 'Dooro hal ama ka badan',
      skip: 'Hadda ka bood',
    },
    profile: {
      editProfile: 'Qurxi Profile-ka',
      modalTitle: 'Qurxi Profile-kaaga',
      modalSubtitle: 'Beddel sawirka gadaal (Banner), sawirka profile-ka, magacaaga, iyo faahfaahinta.',
      livePreview: 'Muuqaalka Profile-ka',
      displayName: 'Magaca Muuqda',
      displayNamePlaceholder: 'Geli magacaaga...',
      bioLabel: 'Faahfaahin Gaaban (Ikhtiyaari)',
      bioPlaceholder: 'Jecel filimada Action-ka iyo sheekooyinka...',
      avatarLabel: 'Sawirka Profile-ka',
      changeAvatar: 'Beddel Sawirka',
      resetGoogleAvatar: 'Isticmaal Google',
      bannerLabel: 'Sawirka Gadaal (Banner)',
      uploadBanner: 'Soo Geli Sawirka Gadaal',
      removeBanner: 'Ka Saar Sawirka Gadaal',
      accentColorLabel: 'Midabka Gadaal',
      saveProfile: 'Keydi Profile-ka',
      savingProfile: 'Waa la keydinayaa...',
      saveSuccess: 'Profile-kaaga waa la cusboonaysiiyay!',
      saveError: 'Laguma guuleysan keydinta profile-ka. Fadlan mar kale isku day.',
      uploadingMedia: 'Sawirka waa la soo gelinayaa...',
      nameRequiredError: 'Fadlan geli magacaaga.',
      tastesTitle: 'Doorashada & Talada Filimada',
      favoriteCountriesLabel: 'Dalalka Filimada aad Jeceshahay',
      favoriteGenresLabel: 'Noocyada Filimada aad Jeceshahay',
    },
    hero: {
      featuredLabel: 'Filimka La Soo Xulay',
      watchMovie: 'Daawo Filimka',
      moreInfo: 'Faahfaahin',
      addFavorite: 'Liiskayga',
      favorited: 'Ku jira Liiska',
      viewsLabel: 'Daawasho',
    },
    catalog: {
      trendingTitle: 'Filimada Ugu Hadal-Haynta Badan',
      latestReleasesTitle: 'Filimadii Ugu Dambeeyay',
      popularTitle: 'Filimada Caanka ah',
      indianTitle: 'Filimada Hindiya',
      americanTitle: 'Filimada Mareykanka',
      koreanTitle: 'Filimada Kuuriya',
      recommendedTitle: 'Kuwa Lagula Talinayo',
      recentlyAddedTitle: 'Dhawaan la Soo Geliyay',
      continueWatchingTitle: 'Sii Wad Daawashada',
      continueWatchingSubtitle: 'Ka sii wad halkii aad maraysay qalab kasta.',
      allMoviesTitle: 'Dhammaan Filimada',
      topRatedTitle: 'Filimada Ugu Qiimeynta Sarreeya',
      resumeAt: 'Sii wad',
      restartAction: 'Bilow',
      removeProgress: 'Ka saar',
      searchPlaceholder: 'Raadi filim magaciisa, dalka, ama nooca...',
      enterMovieName: 'Raadi magaca filimka, nooca, ama dalka...',
      allCountries: 'Dhammaan Dalalka',
      allGenres: 'Dhammaan Noocyada',
      clearFilters: 'Nadiifi Shaandhaynta',
      sortNewest: 'Kuwa Ugu Cusub',
      sortTopRated: 'Ugu Qiimeynta Sarreeya',
      sortMostViewed: 'Ugu Daawashada Badan',
      sortYear: 'Sannadka Soo Baxay',
      emptyTitle: 'Ma jiro filim ku habboon raadintaada',
      emptyBody: 'Beddel ereyga raadinta ama nadiifi shaandhaynta dalka iyo nooca.',
      noAdminMoviesTitle: 'Weli Wax Filim ah Lama Soo Gelin',
      noAdminMoviesBody:
        'Filimada ay soo geliyaan oo daabacaan maamulayaasha la oggol yahay ayaa halkaan ka muuqan doona.',
      uploadFirstMovieBtn: 'Fur Qaybta Soo Gelinta Filimada',
      noFavoritesTitle: 'Liiskaagu waa maran yahay',
      noFavoritesBody: 'Calaamadee filimada aad jeceshahay si aad halkaan uga hesho si degdeg ah.',
      noContinueTitle: 'Ma jiro daawasho hore',
      noContinueBody: 'Filimada aad bilowdo daawashadooda halkaan ayay ka muuqanayaan si aad u sii waddo.',
      browseMovies: 'Eeg Filimada',
      resultsCount: 'filim',
      completedHistoryTitle: 'Filimada aad Dhammaysay',
      clearHistory: 'Nadiifi Taariikhda',
      watchAgain: 'Mar Kale Daawo',
      addFavoriteBtn: 'Ku dar Liiskayga',
      removeFavoriteBtn: 'Ka saar Liiskayga',
    },
    countries: {
      Indian: 'Hindi',
      American: 'Mareykan',
      Korean: 'Kuuriya',
      Japanese: 'Jabaan',
      Chinese: 'Shiinaha',
      Turkish: 'Turki',
      Other: 'Kale',
    },
    genres: {
      Action: 'Dagaal (Action)',
      Romance: 'Jaceyl (Romance)',
      Comedy: 'Majaajillo (Comedy)',
      Horror: 'Cabsi (Horror)',
      Adventure: 'Tacabur (Adventure)',
      Drama: 'Riwaayad (Drama)',
      'Sci-Fi': 'Saynis (Sci-Fi)',
      Other: 'Kale',
    },
    player: {
      backToMovies: 'Ku laabo Filimada',
      watchMovie: 'Daawo Filimka',
      resumeMovie: 'Sii Wad Filimka',
      restartMovie: 'Ka Bilow Hore',
      myList: 'Liiskayga',
      addRating: 'Qiimee Filimka',
      yourRating: 'Qiimeyntaada',
      communityRating: 'Qiimeyn',
      usersCount: 'qof',
      views: 'daawasho',
      countryLabel: 'Dalka',
      genreLabel: 'Nooca',
      releaseYear: 'Sannadka',
      languageLabel: 'Luqadda',
      durationLabel: 'Muddada',
      moreLikeThis: 'Filimo La Mid Ah',
      commentsTitle: 'Faallooyinka Daawadayaasha',
      commentPlaceholder: 'La wadaag fikraddaada ku saabsan filimkan...',
      replyPlaceholder: 'Qor jawaab...',
      postComment: 'Dir Faallo',
      postReply: 'Ka jawaab',
      reply: 'Ka jawaab',
      cancel: 'Jooji',
      like: 'Jeclayso',
      liked: 'La jeclaystay',
      report: 'Ka warbixi',
      reported: 'La gudbiyay',
      signInToComment: 'Ku gal Google si aad u qorto faallo, uga jawaabto, ama u qiimeyso.',
      signInToWatchNote:
        'Ku gal akoonkaaga Google si aad u keydiso halkii aad maraysay, u qiimeyso filimada, ugana darsato liiskaaga.',
      deleteComment: 'Tirtir',
      noComments: 'Weli faallooyin ma jiraan filimkan. Noqo qofka ugu horreeya.',
      play: 'Daar',
      pause: 'Haki',
      rewind10: 'Dib u celi 10s',
      forward10: 'Hore u mari 10s',
      mute: 'Aamusi',
      unmute: 'Codka fur',
      volume: 'Codka',
      speed: 'Xawaaraha',
      quality: 'Tayada',
      qualityAuto: 'Otomaatig',
      subtitles: 'Qoraalka Hoose',
      subtitlesOff: 'Damsan',
      lock: 'Xir',
      unlock: 'Fur',
      pip: 'Shaashad Yar (PiP)',
      fullscreen: 'Shaashad Buuxda',
      exitFullscreen: 'Ka bax Shaashadda Buuxda',
      fillScreen: 'Buuxi Shaashadda',
      fitScreen: 'Cabirka Asalka',
      sizeLabel: 'Cabirka Shaashadda',
      sizeFill: 'Buuxi Shaashadda',
      sizeFit: 'Cabirka Asalka',
      sizeStretch: 'Fidi (Buuxa)',
      sizeZoom: 'Soo Dhowee (Zoom)',
      size16x9: '16:9 Ballac',
      size4x3: '4:3 Caadi',
      size21x9: '21:9 Shaneemo',
      resumedFrom: 'Waxaa laga sii waday',
      share: 'La wadaag',
      copiedLink: 'Link-ga waa la koobiyay',
      buffering: 'Muuqaalka waa la soo dejinayaa...',
      streamError: 'Suurtagal ma aha in la furo muuqaalkan.',
      retryStream: 'Isku day mar kale',
      swipeSeekHint: 'Raadi',
      swipeVolumeHint: 'Codka',
      theaterMode: 'Shaashad Weyn',
      exitTheaterMode: 'Muuqaalka Caadiga',
      screenLocked: 'Shaashadda waa xiran tahay — Taabo si aad u furto',
      errorNetwork: 'Cilad internet ayaa hakisay daawashada. Hubi khadkaaga oo mar kale isku day.',
      errorFormat: 'Qaabkan muuqaalka ah ma taageero browser-kaagu. Isku day MP4 ama HLS.',
      errorNotFound: 'Faylka muuqaalkan lagama helin server-ka (faylasha ku meel gaarka ahi way tirtirmaan marka server-ku dib u bilowdo). Fadlan mar kale ka soo geli Admin Studio.',
      errorAborted: 'Soo dejinta muuqaalka ayaa kala go’day ka hor inta uusan dhammaan.',
      quality144p: '144p',
      quality240p: '240p',
      quality360p: '360p',
      quality480p: '480p',
      quality720p: '720p HD',
      quality1080p: '1080p Full HD',
      quality1440p: '1440p 2K',
      quality2160p: '2160p 4K',
      upNextLabel: 'Filimka Xiga',
      playingIn: 'Wuxuu bilaabanayaa',
      playNextNow: 'Daar Hadda',
      shortcutsTitle: 'Fureyaasha Kumbuyuutarka',
      shortcutPlayPause: 'Daar / Haki',
      shortcutSeek: 'Dib / Hore 10 ilbiriqsi',
      shortcutFullscreen: 'Shaashad Buuxda',
      shortcutMute: 'Aamusi / Fur Codka',
      shortcutBack: 'Xir / Ka bax',
    },
    admin: {
      title: 'Maamulka Sare & Xarunta Filimada',
      subtitle: 'Soo geli filimo buuxa, maamul isticmaalayaasha, lana soco tirakoobka daawashada ee KP Movies.',
      accessDeniedTitle: 'Meel u Gaar ah Maamulayaasha',
      accessDeniedBody:
        'Kaliya maamulayaasha la oggol yahay ee KP Movies ayaa geli kara qaybtan. Doorka akoonkaagu ma laha awood maamul.',
      backHome: 'Ku laabo KP Movies',
      refreshBtn: 'Cusboonaysii',
      refreshingBtn: 'Waa la cusboonaysiinayaa...',
      tabs: {
        overview: 'Guudmar',
        users: 'Maamulka Isticmaalayaasha',
        movies: 'Soo Gelinta & Kaydka Filimada',
        moderation: 'Faallooyinka',
        analytics: 'Kormeerka Dhaqdhaqaaqa',
      },
      kpis: {
        totalUsers: 'Wadarta Isticmaalayaasha',
        activeUsers: 'Isticmaalayaasha Firfircoon',
        blockedUsers: 'Isticmaalayaasha Xanniban',
        totalMovies: 'Wadarta Filimada',
        publishedMovies: 'Filimada Daabacan',
        totalViews: 'Wadarta Daawashada',
        newToday: 'Isticmaalayaasha Cusub Maanta',
        newMonth: 'Isticmaalayaasha Cusub Bishan',
      },
      charts: {
        activityTitle: 'Jadwalka Dhaqdhaqaaqa Madasha',
        activitySubtitle: 'Isdiiwaangelinta, soo gelitaanka, iyo daawashada filimada ee la diiwaan geliyay',
        topMoviesTitle: 'Filimada Ugu Daawashada Badan',
        topMoviesSubtitle: 'Wadarta daawashada filim kasta',
        days7: '7 Maalmood',
        days30: '30 Maalmood',
        registrations: 'Isdiiwaangelin',
        logins: 'Soo Gelitaan',
        watches: 'Daawasho',
      },
      users: {
        title: 'Diiwaanka Akoonnada Isticmaalayaasha',
        searchPlaceholder: 'Raadi magaca buuxa ama Gmail-ka...',
        filterRole: 'Doorka',
        filterStatus: 'Xaaladda',
        allRoles: 'Dhammaan Doorarka',
        allStatuses: 'Dhammaan Xaaladaha',
        colUser: 'Isticmaalaha',
        colEmail: 'Cinwaanka Gmail',
        colRegistered: 'Taariikhda Isdiiwaangelinta',
        colStatus: 'Xaaladda',
        colRole: 'Doorka',
        colLastActive: 'Dhaqdhaqaaqii Ugu Dambeeyay',
        colActions: 'Tallaabooyinka',
        viewProfile: 'Eeg Xogta',
        promoteAdmin: 'U dallacsii Maamule',
        demoteUser: 'U celi Isticmaale',
        suspendUser: 'Haki',
        reactivateUser: 'Dib u fur',
        deleteUser: 'Tirtir',
        superAdminLocked: 'Milkiilaha la ilaaliyay',
        adminReadOnlyNote:
          'Waxaad ku soo gashay Maamule ahaan. Kaliya Maamulaha Guud ayaa dallacsiin kara doorarka, xannibi kara isticmaalayaasha, ama tirtiri kara akoonnada.',
        noUsersFound: 'Ma jiraan isticmaalayaal ku habboon raadinta ama shaandhaynta.',
        profileModalTitle: 'Faahfaahinta Akoonka Isticmaalaha',
        close: 'Xir',
        deletedAccountsTitle: 'Keydka Akoonnada la Tirtiray / Xannibay',
        deletedAccountsSubtitle:
          'Isticmaalayaasha laga saaray ma geli karaan madasha ilaa dib looga soo celiyo halkan.',
        deletedAccountsEmpty: 'Ma jiraan akoonno la tirtiray oo diiwaangashan.',
        restoreAccess: 'Soo Celi Gelitaanka',
        banUser: 'Xannib Isticmaalaha',
        actionSuccess: 'Cusboonaysiinta isticmaalaha waa la keydiyay.',
        actionError: 'Laguma guuleysan beddelka xogta isticmaalaha.',
      },
      confirm: {
        cancel: 'Jooji',
        confirm: 'Xaqiiji Tallaabada',
        promoteTitle: 'U Dallacsii Maamule',
        promoteBody:
          'Ma siinaysaa isticmaalahan awoodda Maamule si uu u soo geliyo filimo una maamulo faallooyinka? Ma beddeli karo Maamulaha Guud ama doorarka kale.',
        demoteTitle: 'Ka Qaad Awoodda Maamule',
        demoteBody: 'Ma ka qaadaysaa awoodda Maamule adigoo u celinaya Isticmaale Caadi ah?',
        suspendTitle: 'Xannib / Haki Akoonka',
        suspendBody:
          'Ma xannibaysaa isticmaalahan? Waxaa isla markiiba laga joojinayaa daawashada, qiimeynta, faallooyinka, iyo liiska ilaa dib looga furo.',
        reactivateTitle: 'Dib u Fur Akoonka',
        reactivateBody: 'Ma u soo celinaysaa xaaladda shaqeysa akoonkan?',
        deleteTitle: 'Si Joogto ah u Tirtir Akoonka',
        deleteBody:
          'Ma ka saaraysaa xogta isticmaalahan adigoo xannibaya dib u gelitaanka? Waxaad dib u soo celin kartaa gelitaankiisa keydka hoose.',
        restoreAccessTitle: 'Soo Celi Gelitaanka Akoon la Tirtiray',
        restoreAccessBody:
          'Ma ka qaadaysaa xannibaadda Gmail-kan si isticmaaluhu mar kale u soo galo?',
        deleteMovieTitle: 'Tirtir Filimka',
        deleteMovieBody:
          'Ma ka tirtiraysaa filimkan, sawirkiisa, faylka muuqaalka, iyo faylka qoraalka hoose si joogto ah?',
      },
      movieAdmin: {
        studioTitle: 'Soo Gelinta & Maamulka Filimada',
        studioSubtitle:
          'Soo geli filimo buuxa ilaa 3+ saacadood toos uga soo qaad telefoon ama kombiyuutar kuna keydi Firebase Storage.',
        uploadNewMovie: 'Soo Geli Filim Cusub',
        editMovie: 'Wax ka beddel Filimka',
        searchMovies: 'Raadi filimada la soo geliyay...',
        allPublishedStates: 'Dhammaan Xaaladaha',
        movieTitle: 'Magaca Filimka',
        movieTitleSo: 'Magaca Filimka (Soomaali - Ikhtiyaari)',
        description: 'Faahfaahinta Filimka',
        descriptionSo: 'Faahfaahinta Filimka (Soomaali - Ikhtiyaari)',
        country: 'Dalka Filimka',
        genre: 'Nooca Filimka',
        releaseYear: 'Sannadka Soo Baxay',
        languageOptional: 'Luqadda Filimka (Ikhtiyaari, tusaale Hindi, Af-Ingiriisi)',
        durationLabel: 'Muddada Filimka (Otomaatig kadib soo gelinta)',
        coverImage: 'Sawirka Hordhaca ah (Cover)',
        uploadCoverBtn: 'Soo Geli Sawirka Filimka',
        coverPreviewLabel: 'Horudhaca Sawirka',
        videoFileTitle: 'Faylka Muuqaalka Filimka (Ugu badnaan 3 GB · Joogto)',
        videoFileHint:
          'Faylasha ilaa 3 GB si joogto ah ayay ugu keydsamaan Cloud Firebase Storage adigoo hakin kara ama sii wadi kara.',
        chooseVideoBtn: 'Dooro Muuqaalka Filimka',
        replaceVideoBtn: 'Beddel Muuqaalka Filimka',
        videoUrlLabel: 'Ama geli link-ga MP4 / HLS (.m3u8)',
        videoPreviewLabel: 'Horudhaca Filimka Ka Hor Daabacaadda',
        subtitleFileTitle: 'Faylka Qoraalka Hoose - Ikhtiyaari (.vtt ama .srt)',
        uploadSubtitleBtn: 'Soo Geli Qoraalka (.vtt / .srt)',
        subtitleUrlLabel: 'Ama geli link-ga faylka qoraalka',
        subtitleLanguageLabel: 'Magaca Qoraalka (tusaale English, Somali)',
        clearSubtitle: 'Ka saar Qoraalka',
        featured: 'Ka muuji Bogga Hore (Hero)',
        publishedLabel: 'Si toos ah ugu daabac KP Movies',
        publishedStatus: 'La Daabacay',
        draftStatus: 'Qabyo (Qarsoon)',
        publishAction: 'Daabac',
        unpublishAction: 'Qari (Draft)',
        saveMovie: 'Keydi Filimka',
        pauseUpload: 'Haki',
        resumeUpload: 'Sii wad',
        cancelUpload: 'Jooji',
        uploadingLabel: 'Waa la soo gelinayaa',
        uploadPausedLabel: 'La hakiyay',
        uploadComplete: 'Soo gelinta waa dhammaatay — diyaar u ah horudhac iyo keydin.',
        delete: 'Tirtir',
        edit: 'Beddel',
        noMoviesUploaded: 'Weli wax filim ah lama soo gelin. Riix "Soo Geli Filim Cusub".',
        saveSuccess: 'Filimka si guul leh ayaa loogu keydiyay KP Movies.',
        saveError: 'Keydinta filimka way fashilantay. Hubi xogta iyo ogolaanshahaaga.',
        missingMediaError:
          'Fadlan soo geli sawirka filimka iyo faylka muuqaalka (ama link sax ah) ka hor intaadan keydin.',
        optionalBilingualToggle: 'Ku dar cinwaan & sharaxaad Soomaali ah (ikhtiyaari)',
        processingVideoLabel: 'Muuqaalka waxaa loo diyaarinayaa daawasho degdeg ah...',
        multiQualityTitle: 'Tayooyin Dheeraad ah (Ikhtiyaari)',
        multiQualityHint: 'Soo geli ama ku dar link-yo 144p ilaa 4K, ama isticmaal HLS (.m3u8) / DASH (.mpd).',
        storagePermanentCloud: 'Kaydka Joogtada ah ee Cloud Firebase Storage wuu shaqeynayaa (Filimo ilaa 3 GB).',
        storageHybridTitle: 'Hawlgeli Cloud Firebase Storage (Ilaa 3 GB Joogto ah)',
        storageHybridBody: 'Muuqaallada <= 22 MB, sawirrada, qoraalka hoose, iyo profile-ka si joogto ah ayay haddaba ugu keydsamaan Firestore. Si filimada ilaa 3 GB si joogto ah ugu keydsamaan Cloud Firebase Storage, ka fur Storage gudaha Firebase Console (Get Started) kadibna ku dhaji Storage Rules.',
        recheckStorageBtn: 'Hubi Kaydka',
        openFirebaseStorageBtn: 'Fur Firebase Storage',
        copyStorageRulesBtn: 'Koobiyee Storage Rules',
        copiedStorageRulesBtn: 'Waa la koobiyeeyay',
        badgePermanent: 'Joogto (Permanent)',
        badgeTemporary: 'Ku-meel-gaar (Dib u soo geli)',
      },
      moderation: {
        title: 'Maamulka Faallooyinka',
        subtitle: 'Qari faallooyinka aan habboonayn ama si joogto ah u tirtir.',
        hide: 'Qari',
        restore: 'Soo celi',
        delete: 'Tirtir',
        visible: 'Muuqda',
        hidden: 'Qarsoon',
        reportsLabel: 'warbixin',
        noComments: 'Weli wax faallo ah lama diiwaan gelin.',
        filterAll: 'Dhammaan',
        filterReported: 'La soo sheegay',
        filterHidden: 'Qarsoon',
        searchComments: 'Raadi faallo, magac, ama filim...',
        confirmDeleteTitle: 'Si Joogto ah u Tirtir Faallada',
        confirmDeleteBody: 'Ma hubtaa inaad tirtirto faalladan? Lama soo celin karo.',
      },
      analytics: {
        title: 'Falanqaynta Dhaqdhaqaaqa & Daawashada',
        subtitle: 'Xog sax ah oo laga soo saaray dhacdooyinka isdiiwaangelinta, gelitaanka, iyo daawashada.',
        recentlyActive: 'Isticmaalayaasha Dhawaan Firfircoonaa',
        mostWatchedMovies: 'Filimada Ugu Daawashada Badan',
        recentEvents: 'Dhaqdhaqaaqii Ugu Dambeeyay',
        eventRegister: 'Akoon Cusub',
        eventLogin: 'Gelitaan Google',
        eventWatch: 'Filim la Daawaday',
        eventRate: 'Filim la Qiimeeyay',
        eventComment: 'Faallo la Qoray',
        eventRoleChange: 'Door la Beddelay',
        eventStatusChange: 'Xaalad la Beddelay',
        eventAccountDeleted: 'Akoon la Tirtiray',
        eventAccountRestored: 'Gelitaan la Soo Celiyay',
        dailySummary: 'Dhaqdhaqaaqa Maanta',
        monthlySummary: 'Dhaqdhaqaaqa 30-ka Maalmood',
        privacyNotice:
          'Ilaalinta xogta gaarka ah: Kaliya waqtiyada muhiimka ah iyo tixraaca filimka ayaa la diiwaan geliyaa.',
      },
    },
    network: {
      offlineNotice: 'Internet-kaaga ayaa go’an. Daawashada iyo keydinta waxay soo laabanayaan marka khadku xirmo.',
      backOnlineNotice: 'Internet-kii wuu soo laabtay — waxaa la xiriiriyay KP Movies.',
    },
    footer: {
      rights: 'KP Movies. Xuquuqda oo dhan way xifdisan tahay.',
      tagline: 'Madal Daawasho Filimo Tayeysan.',
    },
  },
};
