import { daysUntil } from '../../lib/format'

export function validateGig({ title, category, budget, wantedBy, description }) {
  const errors = {}

  const cleanTitle = title.trim()
  if (!cleanTitle) errors.title = 'Say in one line what you need.'
  else if (cleanTitle.length < 3 || cleanTitle.length > 100) errors.title = 'Keep the title between 3 and 100 characters.'

  if (!category) errors.category = 'Choose a category.'

  const amount = Number(budget)
  if (!budget.trim()) errors.budget = 'Say what you will pay.'
  else if (amount <= 0) errors.budget = 'A budget of zero will not get offers. Put a real number, even a small one.'
  else if (!Number.isInteger(amount) || amount > 10000) errors.budget = 'A whole number of dollars, up to 10,000.'

  if (!wantedBy) errors.wantedBy = 'Pick a date.'
  else if (daysUntil(wantedBy) < 0) errors.wantedBy = 'That date has gone. Pick today or later.'

  const cleanDescription = description.trim()
  if (!cleanDescription) errors.description = 'Describe the job, so people know what they are offering on.'
  else if (cleanDescription.length < 10) errors.description = 'Add a little more: at least 10 characters.'
  else if (cleanDescription.length > 2000) errors.description = 'Keep it under 2,000 characters.'

  return errors
}