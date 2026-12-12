function unavailable() {
  return Response.json(
    {
      message:
        "The backend is not connected yet. Please try again after the site is configured.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  )
}

export {
  unavailable as GET,
  unavailable as POST,
  unavailable as PUT,
  unavailable as DELETE,
  unavailable as PATCH,
}
