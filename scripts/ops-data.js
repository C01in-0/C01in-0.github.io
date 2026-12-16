'use strict';

function friendEntry(person) {
  return {
    id: 'site-' + encodeURIComponent(person.name).replaceAll('%', ''),
    host: new URL(person.link).hostname.replace(/^www\./, '')
  };
}

hexo.extend.helper.register('friendEntry', friendEntry);
hexo.extend.generator.register('friend-index', function () {
  const people = hexo.locals.get('data').link.flatMap(group => group.link_list);
  const index = people.map(person => {
    const {id, host} = friendEntry(person);
    return { title: person.name, subtitle: person.descr, keywords: host,
      url: '/link/#' + id, icon: 'fa-link', type: 'friend', category: '友链' };
  });
  return {path: 'data/friends.json', data: JSON.stringify(index)};
});
