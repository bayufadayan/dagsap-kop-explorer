export function getOriginScrollState(scrollWidth, clientWidth, scrollLeft) {
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  return {
    overflow: maxScroll > 1,
    canLeft: scrollLeft > 1,
    canRight: maxScroll - scrollLeft > 1,
  };
}
