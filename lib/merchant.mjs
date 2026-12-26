export const merchant = {
  brand: 'CTF Container',
  legalName: 'CTF UG (haftungsbeschränkt)',
  director: 'Joachim Freund', foundingDate: '2013',
  street: 'Fischergasse 20', postalCode: '63773', city: 'Goldbach',
  court: 'Amtsgericht Aschaffenburg', registration: 'HRB 12530',
  euid: 'DED4102V.HRB12530', vat: 'DE290338215',
  email: 'info@ctfcontainer.de', telephone: '+49 1590 7925032',
}
export const phoneLink = 'tel:' + merchant.telephone.replaceAll(' ', '')
export const mailLink = 'mailto:' + merchant.email
export const address = [merchant.street, merchant.postalCode + ' ' + merchant.city, 'Deutschland'].join(', ')
export const organization = {
  '@type': 'Organization', name: merchant.brand, legalName: merchant.legalName,
  url: 'https://ctfcontainer.de/', foundingDate: merchant.foundingDate,
  logo: 'https://ctfcontainer.de/ctf-container.svg',
  telephone: phoneLink.slice(4), email: merchant.email, vatID: merchant.vat,
  identifier: {'@type':'PropertyValue', propertyID:'EUID', value:merchant.euid},
  address: {'@type':'PostalAddress', streetAddress:merchant.street,
    postalCode:merchant.postalCode, addressLocality:merchant.city, addressCountry:'DE'},
}
