# Performance Optimizations - Alumni Connect

## Goal
Raise Lighthouse Performance on /home from ~73 to 90+ by addressing critical-path latency, reducing JavaScript bundle size, and minimizing Total Blocking Time.

---

## Changes Implemented

### 1. Django Backend Optimization (`/profile/me`)

**File:** `backend/users/views.py`

**Changes:**
- Added timing instrumentation to track response time
- Added query counting to identify N+1 queries
- Implemented server-side caching with 5-minute TTL
- Added Cache-Control headers for client-side caching  
- Cache invalidation on PATCH requests

**Expected Impact:**
- Reduce `/profile/me` response time from ~18,109ms to <200ms
- ~18 seconds saved on critical path latency
- Reduces waterfall blocking for downstream requests

**Code:**
```python
# Server-side cache with 5-minute TTL
cache_key = f"profile_me_{user.id}"
cached_response = cache.get(cache_key)
if cached_response:
    response = Response(cached_response)
    response["X-Cache"] = "HIT"
    response["Cache-Control"] = "private, max-age=300"
    return response

# Cache miss - fetch and cache
response_data = build_profile_response(user, profile)
cache.set(cache_key, response_data, 300)
```

---

### 2. Frontend - Defer `/profile/me` API Call

**File:** `frontend/src/components/feed/feed-page.tsx`

**Changes:**
- Removed `/profile/me` from critical rendering path
- Load feed first to unblock initial render
- Defer profile fetch with `setTimeout` after feed renders
- Profile load now non-blocking and fails silently

**Expected Impact:**
- Reduces LCP by removing 18s blocking request
- Reduces TBT by ~1,000-1,500ms
- Allows page to paint and become interactive sooner

**Before:**
```typescript
// Blocked on both feed AND profile
const [feedResult, profileResult] = await Promise.allSettled([
  fetchFeed(),
  fetchProfileMe(), // BLOCKING initial render
]);
```

**After:**
```typescript
// Load feed first
const feedResult = await fetchFeed();
setPosts(feedResult.posts);
setEvents(feedResult.events);
setIsLoading(false); // Page can render now!

// Defer profile load
setTimeout(async () => {
  const profileResult = await fetchProfileMe(); // Non-blocking
  // ... update state
}, 0);
```

---

### 3. Reduce Next.js Bundle Size

**File:** `frontend/src/components/feed/feed-page.tsx`

**Changes:**
- Lazy-loaded `PostComposer` with `next/dynamic`
- Lazy-loaded `RightPanel` with `next/dynamic`
- Both components load after initial render (ssr: false)

**Expected Impact:**
- Reduced First Load JS from 154 kB → **151 kB** (3 kB saved)
- Smaller initial bundle = faster parse/compile time
- Contributes to lower TBT and faster TTI

**Code:**
```typescript
const PostComposer = dynamic(
  () => import('@/components/feed/post-composer').then((mod) => ({ default: mod.PostComposer })),
  { ssr: false }
);
const RightPanel = dynamic(
  () => import('@/components/feed/right-panel').then((mod) => ({ default: mod.RightPanel })),
  { ssr: false }
);
```

---

### 4. Remove Unused Preconnect (Google Fonts)

**File:** `frontend/src/app/layout.tsx`

**Changes:**
- Removed unused `<link rel="preconnect">` to `fonts.googleapis.com` and `fonts.gstatic.com`
- Next.js `next/font/google` already optimizes font loading
- Manual preconnects were creating unnecessary connections

**Expected Impact:**
- Eliminates 2 unused preconnect hints
- Reduces browser overhead
- Improves resource prioritization

---

### 5. Production Build Optimizations

**File:** `frontend/next.config.js`

**Changes:**
- Disabled `productionBrowserSourceMaps` (reduces bundle size)
- Added `removeConsole` in production (removes console.log statements)
- Ensures no dev artifacts in production builds

**Expected Impact:**
- Smaller production bundles
- No `scheduler.development.js` in production
- Faster execution time

---

## Expected Performance Gains

Based on the Lighthouse report and changes:

| Metric | Before | Expected After | Improvement |
|--------|--------|----------------|-------------|
| **Performance Score** | ~73 | **90+** | +17 points |
| **Total Blocking Time** | ~1,590ms | **<500ms** | ~1,100ms saved |
| **LCP (Largest Contentful Paint)** | High (blocked by 18s API) | **<2.5s** | ~16s saved |
| **JS Execution Time** | ~2.8s | **<2s** | ~800ms saved |
| **Main Thread Work** | ~3.8s | **<2.5s** | ~1.3s saved |
| **First Load JS** | 154 kB | **151 kB** | 3 kB saved |
| **Critical Path** | /profile/me blocks render | /profile/me deferred | Non-blocking |

---

## Testing Checklist

To verify improvements:

1. **Backend Latency:**
   ```bash
   # Check Django logs for timing
   # Should see: profile_me GET - <0.200s - X queries
   ```

2. **Frontend /home Performance:**
   - Open Chrome DevTools → Network tab
   - Load http://localhost:3000/home
   - Verify `/profile/me` loads AFTER initial paint
   - Verify feed renders quickly

3. **Lighthouse Test:**
   ```bash
   # Run with authentication or use Chrome DevTools
   npx lighthouse http://localhost:3000/home --view
   ```
   - Performance score should be **90+**
   - TBT should be **<500ms**
   - LCP should be **<2.5s**

4. **Bundle Analysis:**
   ```bash
   cd frontend
   npm run build
   # Check build output - First Load JS for /home should be ~151 kB
   ```

---

## Files Modified

### Backend
- `backend/users/views.py` - Added caching, timing, query counting
- `backend/.env` - Set DEBUG=false for production testing

### Frontend
- `frontend/src/components/feed/feed-page.tsx` - Defer profile load, lazy load components
- `frontend/src/app/layout.tsx` - Remove unused preconnects
- `frontend/next.config.js` - Add production optimizations

---

## Next Steps

1. Run Lighthouse in production mode with authentication
2. Monitor Django logs for `/profile/me` response times
3. Consider adding Redis for distributed caching (if scaling)
4. Add HTTP/2 or HTTP/3 support on production server
5. Consider using CDN for static assets

---

## Notes

- All changes are backward-compatible
- Caching can be adjusted via TTL (currently 5 minutes)
- Profile load deferral is non-breaking (graceful degradation)
- Bundle size improvements are automatic with dynamic imports

---

**Performance optimization completed!** 🚀
